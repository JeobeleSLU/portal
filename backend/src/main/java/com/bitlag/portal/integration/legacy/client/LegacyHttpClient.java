package com.bitlag.portal.integration.legacy.client;

import com.bitlag.portal.config.LegacyPortalProperties;
import com.bitlag.portal.exception.LegacyPortalUnavailableException;
import com.bitlag.portal.exception.LegacySessionExpiredException;
import org.jsoup.Connection;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.net.URI;
import java.net.URISyntaxException;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

/***
 * HTTP client for the legacy iSLU portal.
 * - Per-user cookie jar (thread-safe)
 * - Form discovery for login (no hardcoded field names)
 * - Request throttling (500ms default)
 * - Retry with exponential backoff
 * - Legacy session expiry detection (login page HTML or 302 to login)
 */
@Component
public class LegacyHttpClient {

    private static final Logger log = LoggerFactory.getLogger(LegacyHttpClient.class);
    private static final String LOGIN_PATH = "/"; // portal.slu.edu.ph/
    private static final String LOGIN_URL_SUFFIX = "login";

    private final LegacyPortalProperties properties;
    private final RestClient restClient;
    private final Map<String, UserCookieJar> cookieJars = new ConcurrentHashMap<>();
    private final ReentrantLock throttleLock = new ReentrantLock();
    private long lastRequestTime = 0;

    public LegacyHttpClient(LegacyPortalProperties properties) {
        this.properties = properties;
        this.restClient = RestClient.builder()
                .baseUrl(properties.legacy().baseUrl())
                .defaultHeader(HttpHeaders.USER_AGENT, properties.legacy().userAgent())
                .build();
    }

    @PostConstruct
    public void init() {
        log.info("LegacyHttpClient initialized for base URL: {}", properties.legacy().baseUrl());
    }

    /***
     * Get or create a cookie jar for the given session ID.
     */
    public UserCookieJar getCookieJar(String sessionId) {
        return cookieJars.computeIfAbsent(sessionId, k -> new UserCookieJar());
    }

    /***
     * Remove a cookie jar (on logout).
     */
    public void removeCookieJar(String sessionId) {
        cookieJars.remove(sessionId);
    }

    /***
     * Perform login to the legacy portal.
     * Discovers the login form dynamically, submits credentials.
     *
     * @param idNumber student ID number
     * @param password student password
     * @param sessionId Spring session ID to associate the cookie jar with
     * @return true if login successful
     * @throws LegacySessionExpiredException if credentials invalid
     * @throws LegacyPortalUnavailableException if portal unreachable
     */
    public boolean login(String idNumber, String password, String sessionId) {
        UserCookieJar cookieJar = getCookieJar(sessionId);
        
        try {
            // 1. GET login page to discover form
            Document loginPage = get(properties.legacy().baseUrl() + LOGIN_PATH, cookieJar);
            LoginForm form = discoverLoginForm(loginPage);
            
            // 2. Prepare form data
            MultiValueMap<String, String> formData = new LinkedMultiValueMap<>();
            formData.add(form.usernameField(), idNumber);
            formData.add(form.passwordField(), password);
            // Include any hidden fields
            form.hiddenFields().forEach((k, v) -> formData.add(k, v));
            
            // 3. POST login
            Document response = post(form.actionUrl(), formData, cookieJar);
            
            // 4. Check for success (302 to /students/home or similar)
            if (isLoginSuccessful(response)) {
                log.info("Legacy login successful for session: {}", sessionId);
                return true;
            } else {
                log.warn("Legacy login failed for session: {}", sessionId);
                throw new LegacySessionExpiredException("Invalid credentials or login failed");
            }
            
        } catch (LegacySessionExpiredException | LegacyPortalUnavailableException e) {
            throw e;
        } catch (Exception e) {
            log.error("Legacy login error for session: {}", sessionId, e);
            throw new LegacyPortalUnavailableException("Login failed: " + e.getMessage(), e);
        }
    }

    /***
     * GET a page from the legacy portal with throttling and retry.
     */
    public Document get(String url, UserCookieJar cookieJar) {
        return executeWithRetry(() -> {
            try {
                throttle();
                Connection conn = Jsoup.connect(url)
                        .cookies(cookieJar.getCookies())
                        .timeout((int) properties.legacy().readTimeout().toMillis())
                        .followRedirects(false); // Handle redirects manually
                
                Connection.Response response = conn.execute();
                cookieJar.updateCookies(response.cookies());
                
                // Check for session expiry (redirect to login or login page content)
                if (isSessionExpired(response)) {
                    throw new LegacySessionExpiredException("Legacy session expired");
                }
                
                return response.parse();
            } catch (IOException e) {
                throw new LegacyPortalUnavailableException("Failed to GET " + url, e);
            }
        });
    }

    /***
     * POST form data to the legacy portal.
     */
    public Document post(String url, MultiValueMap<String, String> formData, UserCookieJar cookieJar) {
        return executeWithRetry(() -> {
            try {
                throttle();
                Connection conn = Jsoup.connect(url)
                        .cookies(cookieJar.getCookies())
                        .data(formData.toSingleValueMap())
                        .method(Connection.Method.POST)
                        .timeout((int) properties.legacy().readTimeout().toMillis())
                        .followRedirects(false);
                
                Connection.Response response = conn.execute();
                cookieJar.updateCookies(response.cookies());
                
                if (isSessionExpired(response)) {
                    throw new LegacySessionExpiredException("Legacy session expired during POST");
                }
                
                return response.parse();
            } catch (IOException e) {
                throw new LegacyPortalUnavailableException("Failed to POST " + url, e);
            }
        });
    }

    /***
     * Discover the login form from the login page HTML.
     * Finds the form with password input, extracts action URL and all input fields.
     */
    private LoginForm discoverLoginForm(Document loginPage) {
        Elements forms = loginPage.select("form");
        
        for (Element form : forms) {
            Elements passwordInputs = form.select("input[type=password]");
            if (!passwordInputs.isEmpty()) {
                String action = form.attr("action");
                if (action.isEmpty()) {
                    action = properties.legacy().baseUrl() + LOGIN_PATH;
                } else if (!action.startsWith("http")) {
                    action = properties.legacy().baseUrl() + action;
                }
                
                Elements inputs = form.select("input");
                String usernameField = null;
                String passwordField = null;
                Map<String, String> hiddenFields = new HashMap<>();
                
                for (Element input : inputs) {
                    String type = input.attr("type").toLowerCase();
                    String name = input.attr("name");
                    String value = input.attr("value");
                    
                    if (name.isEmpty()) continue;
                    
                    if ("password".equals(type)) {
                        passwordField = name;
                    } else if ("text".equals(type) || "email".equals(type) || "number".equals(type) || type.isEmpty()) {
                        // Heuristic: first non-hidden, non-password text-like field is username
                        if (usernameField == null && !"hidden".equals(type)) {
                            usernameField = name;
                        }
                    } else if ("hidden".equals(type)) {
                        hiddenFields.put(name, value);
                    }
                }
                
                // Fallback: if no text field found, use first non-password, non-hidden
                if (usernameField == null) {
                    for (Element input : inputs) {
                        String type = input.attr("type").toLowerCase();
                        String name = input.attr("name");
                        if (!name.isEmpty() && !"password".equals(type) && !"hidden".equals(type) && !"submit".equals(type)) {
                            usernameField = name;
                            break;
                        }
                    }
                }
                
                if (usernameField != null && passwordField != null) {
                    log.debug("Discovered login form: action={}, usernameField={}, passwordField={}, hiddenFields={}",
                            action, usernameField, passwordField, hiddenFields.keySet());
                    return new LoginForm(action, usernameField, passwordField, hiddenFields);
                }
            }
        }
        
        throw new LegacyPortalUnavailableException("Could not discover login form on legacy portal");
    }

    private boolean isLoginSuccessful(Document response) {
        // Success: redirected to /students/home or contains student dashboard elements
        String html = response.html();
        return html.contains("mws-username") || html.contains("/students/home")
                || html.contains("mws-navigation");
    }

    private boolean isSessionExpired(Connection.Response response) {
        int status = response.statusCode();
        String location = response.header("Location");
        
        // 302 redirect to login page
        if (status == HttpStatus.FOUND.value() && location != null) {
            return location.contains(LOGIN_URL_SUFFIX) || location.endsWith("/");
        }
        
        // 200 but content is login page
        if (status == HttpStatus.OK.value()) {
            String contentType = response.contentType();
            if (contentType != null && contentType.contains("text/html")) {
                try {
                    Document doc = response.parse();
                    return doc.select("form").stream()
                            .anyMatch(f -> !f.select("input[type=password]").isEmpty());
                } catch (IOException e) {
                    return false;
                }
            }
        }
        
        return false;
    }

    private void throttle() {
        throttleLock.lock();
        try {
            long now = System.currentTimeMillis();
            long elapsed = now - lastRequestTime;
            long throttleMs = properties.legacy().throttleMs();
            if (elapsed < throttleMs) {
                Thread.sleep(throttleMs - elapsed);
            }
            lastRequestTime = System.currentTimeMillis();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } finally {
            throttleLock.unlock();
        }
    }

    private <T> T executeWithRetry(java.util.function.Supplier<T> supplier) {
        int maxRetries = properties.legacy().maxRetries();
        Duration backoff = properties.legacy().retryBackoff();
        
        Exception lastException = null;
        for (int attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                return supplier.get();
            } catch (LegacySessionExpiredException e) {
                throw e; // Don't retry session expiry
            } catch (Exception e) {
                lastException = e;
                if (attempt < maxRetries) {
                    log.warn("Legacy request failed (attempt {}/{}), retrying in {}ms: {}",
                            attempt + 1, maxRetries + 1, backoff.toMillis(), e.getMessage());
                    try {
                        Thread.sleep(backoff.toMillis() * (attempt + 1L));
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        throw new LegacyPortalUnavailableException("Interrupted during retry", ie);
                    }
                }
            }
        }
        throw new LegacyPortalUnavailableException("Max retries exceeded", lastException);
    }

    /***
     * Discovered login form structure.
     */
    public record LoginForm(
            String actionUrl,
            String usernameField,
            String passwordField,
            Map<String, String> hiddenFields
    ) {}

    /***
     * Per-user cookie jar.
     */
    public static class UserCookieJar {
        private final Map<String, String> cookies = new ConcurrentHashMap<>();

        public Map<String, String> getCookies() {
            return Map.copyOf(cookies);
        }

        public void updateCookies(Map<String, String> newCookies) {
            if (newCookies != null) {
                cookies.putAll(newCookies);
            }
        }

        public void clear() {
            cookies.clear();
        }
    }
}
