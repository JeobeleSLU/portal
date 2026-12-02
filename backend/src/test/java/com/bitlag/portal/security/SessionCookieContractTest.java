package com.bitlag.portal.security;

import com.bitlag.portal.config.SecurityConfig;
import com.bitlag.portal.integration.legacy.client.LegacyHttpClient;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.core.env.Environment;
import org.springframework.core.io.ClassPathResource;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.util.StreamUtils;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.Socket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

/**
 * Locks down the <em>wire</em> contract of the portal session, over a real Tomcat.
 *
 * <p>{@code MeControllerTest} is a web slice: it never exercises a container, so it cannot see the
 * cookie at all. That is exactly where the production break lived — {@code application.yml} declared
 * the session cookie under {@code spring.servlet.session.cookie.*}, which is not a Spring Boot
 * property, so Tomcat kept its default {@code JSESSIONID} name and dropped {@code SameSite} /
 * {@code Max-Age}. Every consumer that forwards the session <em>by name</em> (the Next.js server
 * components, {@code SecurityConfig#SESSION_COOKIE_NAME}, {@code AuthService#logout}, the OpenAPI
 * security scheme) then sent a cookie the backend never looked at, and {@code GET /api/me} answered
 * 401 for a perfectly valid session.</p>
 *
 * <p>These tests therefore assert on the actual HTTP exchange:</p>
 * <ol>
 *   <li>the cookie issued by {@code POST /api/auth/login} carries the declared name and attributes,
 *       and no {@code JSESSIONID};</li>
 *   <li>that cookie authenticates a <strong>subsequent</strong> {@code GET /api/me} — twice, so a
 *       one-shot session cannot pass;</li>
 *   <li>{@code GET /api/me} without a cookie answers <strong>401</strong> and mints no session
 *       (a 401 that sets a cookie would clobber the caller's real one);</li>
 *   <li>the same session id is rejected under a foreign cookie name, and honoured for any
 *       {@code Host} header — the server-to-server case.</li>
 * </ol>
 *
 * <p>Only the legacy portal client is mocked, so no network and no credentials are involved; the
 * session, the security filter chain, {@code AuthService}, the repositories and the container are
 * the real ones.</p>
 */
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        // Own in-memory database: the container-backed context must not share (and re-create) the
        // schema of the MockMvc contexts.
        properties = "spring.datasource.url=jdbc:h2:mem:session-contract;DB_CLOSE_DELAY=-1;MODE=MySQL")
@ActiveProfiles("test")
class SessionCookieContractTest {

    private static final String ID_NUMBER = "2099-00001";
    private static final String LOGIN_BODY =
            "{\"idNumber\":\"" + ID_NUMBER + "\",\"password\":\"test-only-password\"}";

    @Autowired
    private Environment environment;

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @LocalServerPort
    private int port;

    /** Stands in for the legacy iSLU portal so the login leg never touches the network. */
    @MockitoBean
    private LegacyHttpClient legacyHttpClient;

    @BeforeEach
    void stubLegacyPortal() throws Exception {
        Document homePage = Jsoup.parse(new String(StreamUtils.copyToByteArray(
                new ClassPathResource("fixtures/iSLU Student Portal.html").getInputStream()),
                StandardCharsets.UTF_8));

        when(legacyHttpClient.login(anyString(), anyString(), anyString())).thenReturn(true);
        when(legacyHttpClient.get(anyString(), any())).thenReturn(homePage);
    }

    @Test
    @DisplayName("POST /api/auth/login issues the declared session cookie, not JSESSIONID")
    void loginIssuesTheDeclaredSessionCookie() throws Exception {
        String setCookie = loginSetCookie();

        assertThat(setCookie)
                .as("the live cookie name must match SecurityConfig#SESSION_COOKIE_NAME")
                .startsWith(SecurityConfig.SESSION_COOKIE_NAME + "=")
                .contains("Path=/")
                .contains("HttpOnly")
                .contains("SameSite=Lax")
                // No Max-Age: that property is an ABSOLUTE expiry stamped once at login, which
                // logged actively-working students out mid-task while the server-side idle
                // timeout was still warm. The idle timeout is the only lifetime control.
                .doesNotContain("Max-Age")
                .doesNotContain("JSESSIONID");
    }

    @Test
    @DisplayName("the cookie contract is declared under server.servlet.session, not spring.servlet")
    void cookiePropertiesAreBoundUnderTheServerPrefix() {
        // This is the regression that 307'd every server-rendered page to /login: the whole block
        // sat under `spring.servlet.session.cookie.*`, which Boot ignores, so Tomcat kept issuing
        // JSESSIONID and the proxy forwarded a cookie the backend never looked for.
        assertThat(environment.getProperty("server.servlet.session.cookie.name"))
                .isEqualTo(SecurityConfig.SESSION_COOKIE_NAME);
        assertThat(environment.getProperty("server.servlet.session.cookie.http-only", Boolean.class))
                .as("the session cookie must stay httpOnly")
                .isTrue();
        assertThat(environment.getProperty("server.servlet.session.cookie.same-site"))
                .isEqualToIgnoringCase("lax");
        assertThat(environment.getProperty("server.servlet.session.cookie.path")).isEqualTo("/");

        assertThat(environment.containsProperty("spring.servlet.session.cookie.name"))
                .as("spring.servlet.session.cookie.* binds nothing and silently reverts to JSESSIONID")
                .isFalse();
        assertThat(environment.containsProperty("server.servlet.session.cookie.max-age"))
                .as("cookie max-age is an absolute expiry, not an idle timeout")
                .isFalse();
    }

    @Test
    @DisplayName("the session from POST /api/auth/login authenticates a SUBSEQUENT GET /api/me")
    void loginSessionIsReusedAcrossRequests() throws Exception {
        String sessionCookie = sessionCookie(loginSetCookie());

        HttpResponse<String> first = getMe(sessionCookie);
        assertThat(first.statusCode())
                .as("same container, same session store — the cookie must still be valid: %s",
                        first.body())
                .isEqualTo(200);
        assertThat(first.headers().allValues("Set-Cookie"))
                .as("the FIRST authenticated request must not rotate the session id — a rotated "
                        + "cookie cannot be persisted by a server-to-server caller, so the next "
                        + "render would 401 with the cookie it was given")
                .isEmpty();
        assertThat(first.body()).contains("\"idNumber\":\"" + ID_NUMBER + "\"");
        assertThat(first.body()).contains("\"capabilities\":[");
        assertThat(first.body()).contains("\"dashboard\"");

        // A second replay rules out "the session was only valid once" / one-shot lookups.
        HttpResponse<String> second = getMe(sessionCookie);
        assertThat(second.statusCode()).isEqualTo(200);
        assertThat(second.body()).contains("\"idNumber\":\"" + ID_NUMBER + "\"");
    }

    @Test
    @DisplayName("GET /api/me without a session cookie answers 401 and mints no cookie")
    void meWithoutCookieIsUnauthorized() throws Exception {
        HttpResponse<String> anonymous = getMe(null);

        assertThat(anonymous.statusCode())
                .as("anonymous API calls must answer 401, not 403")
                .isEqualTo(401);
        assertThat(anonymous.headers().firstValue("Set-Cookie"))
                .as("a 401 must not create a session: that Set-Cookie would overwrite the "
                        + "caller's real session cookie")
                .isEmpty();
    }

    @Test
    @DisplayName("the session id is only honoured under the configured cookie name")
    void sessionIdIsRejectedUnderAForeignCookieName() throws Exception {
        String sessionCookie = sessionCookie(loginSetCookie());
        String sessionValue = sessionCookie.substring(sessionCookie.indexOf('=') + 1);

        assertThat(getMe(sessionCookie).statusCode()).isEqualTo(200);
        assertThat(getMe("JSESSIONID=" + sessionValue).statusCode())
                .as("the same session id under the wrong name is a different (absent) session")
                .isEqualTo(401);
    }

    @Test
    @DisplayName("the session cookie is honoured for any Host header (server-to-server call)")
    void sessionIsIndependentOfTheHostHeader() throws Exception {
        String sessionCookie = sessionCookie(loginSetCookie());

        assertThat(statusOverRawSocket("backend:8080", sessionCookie))
                .as("Host: backend:8080 must not change the outcome — no host-bound cookie state")
                .isEqualTo(200);
        assertThat(statusOverRawSocket("localhost:" + port, sessionCookie)).isEqualTo(200);
    }

    // ---------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------

    private String loginSetCookie() throws Exception {
        HttpResponse<String> login = http.send(
                HttpRequest.newBuilder(URI.create(baseUrl() + "/api/auth/login"))
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(LOGIN_BODY))
                        .build(),
                HttpResponse.BodyHandlers.ofString());

        assertThat(login.statusCode())
                .as("login must succeed before its cookie can be inspected: %s", login.body())
                .isEqualTo(200);
        return login.headers().firstValue("Set-Cookie")
                .orElseThrow(() -> new AssertionError("login did not set a session cookie"));
    }

    /** Reduces {@code "NAME=value; Path=/; ..."} to the {@code "NAME=value"} cookie pair. */
    private static String sessionCookie(String setCookie) {
        int end = setCookie.indexOf(';');
        return end < 0 ? setCookie : setCookie.substring(0, end);
    }

    private HttpResponse<String> getMe(String cookieHeader) throws Exception {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(baseUrl() + "/api/me")).GET();
        if (cookieHeader != null) {
            builder.header("Cookie", cookieHeader);
        }
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    /**
     * Sends the request over a raw socket: {@code java.net.http.HttpClient} refuses to set
     * {@code Host}, and {@code Connection: close} keeps the read to a single status line.
     */
    private int statusOverRawSocket(String hostHeader, String cookieHeader) throws Exception {
        try (Socket socket = new Socket("127.0.0.1", port)) {
            socket.setSoTimeout(15_000);
            String request = "GET /api/me HTTP/1.1\r\n"
                    + "Host: " + hostHeader + "\r\n"
                    + "Cookie: " + cookieHeader + "\r\n"
                    + "Connection: close\r\n\r\n";
            OutputStream out = socket.getOutputStream();
            out.write(request.getBytes(StandardCharsets.US_ASCII));
            out.flush();

            BufferedReader reader = new BufferedReader(
                    new InputStreamReader(socket.getInputStream(), StandardCharsets.US_ASCII));
            String statusLine = reader.readLine();
            assertThat(statusLine).as("no HTTP status line received").isNotNull();
            return Integer.parseInt(statusLine.split(" ")[1]);
        }
    }

    private String baseUrl() {
        return "http://localhost:" + port;
    }
}
