package com.bitlag.portal.config;

import com.bitlag.portal.security.SessionAuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.session.web.http.CookieSerializer;
import org.springframework.session.web.http.DefaultCookieSerializer;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/***
 * Spring Security configuration for the portal wrapper.
 *
 * <ul>
 *   <li>Session-based API ({@code IF_REQUIRED}). The session store is Tomcat's in-memory one:
 *       Spring Session JDBC auto-configuration is deliberately disabled (see {@code pom.xml}), so
 *       the cookie contract is owned by {@code server.servlet.session.cookie.*} in
 *       {@code application.yml}, not by {@link #cookieSerializer()}.</li>
 *   <li>The session cookie is named {@value #SESSION_COOKIE_NAME}, {@code httpOnly},
 *       {@code SameSite=Lax}, and only ever set over the configured frontend origins (CORS
 *       allow-list below), therefore CSRF is not applicable to {@code /api/**} — see the
 *       {@code csrf(...)} block for the rationale.</li>
 *   <li>Identity comes from the legacy portal login and is rehydrated from the session by
 *       {@link SessionAuthenticationFilter}.</li>
 *   <li>Anonymous API calls must answer <strong>401</strong> (not 403) so the frontend can react by
 *       redirecting to the login page.</li>
 * </ul>
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    /** Session cookie name shared with {@code OpenApiConfig}'s security scheme. */
    public static final String SESSION_COOKIE_NAME = "SESSION";

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                   CorsConfigurationSource corsConfigurationSource) throws Exception {
        http
                .cors(cors -> cors.configurationSource(corsConfigurationSource))
                // CSRF is skipped for the API surface on purpose: the only credential is the
                // httpOnly `SESSION` cookie, which is SameSite=Lax (so browsers will not attach it
                // to cross-site POSTs) and CORS is restricted to the configured frontend origins.
                // A classic double-submit token would add friction to a JSON-only API consumed by a
                // server-rendered Next.js app without adding protection; hardening of the cookie is
                // the actual control.
                .csrf(csrf -> csrf.ignoringRequestMatchers("/api/**"))
                // Stateless 401s must not mint a session. By default
                // ExceptionTranslationFilter saves the rejected request in the
                // HttpSessionRequestCache, which calls request.getSession(true) — so an anonymous
                // call (or one carrying an unknown/expired cookie) answered 401 *and* a fresh
                // `Set-Cookie: SESSION=<new>`. A browser consuming the API through the Next.js
                // proxy would then overwrite its own valid session cookie with that empty one and
                // appear logged out on the next request — i.e. the same cookie looked valid on one
                // path and invalid on another. There is no saved-request replay here (formLogin is
                // off), so the cache is pure downside. Pinned by SessionCookieContractTest.
                .requestCache(cache -> cache.disable())
                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED)
                        // Session-fixation id rotation is DISABLED on purpose, and this is a
                        // contract, not an oversight.
                        //
                        // SessionAuthenticationFilter establishes the Authentication by hand, so
                        // on the first authenticated request Spring Security sees "authenticated,
                        // but the SecurityContextRepository is empty" and applies its default
                        // ChangeSessionIdAuthenticationStrategy: request.changeSessionId(). The
                        // cookie handed out by POST /api/auth/login dies immediately and a new one
                        // is issued on the GET that follows.
                        //
                        // No browser-driven flow notices, but a server-to-server caller cannot
                        // persist a Set-Cookie: Next.js Server Component fetches forward the
                        // browser's cookie and discard the response cookie, so the second render
                        // of /dashboard 401s (or 307s to /login) while the first one works.
                        // Rotation must therefore happen exactly ONCE, at the anonymous ->
                        // authenticated transition inside POST /api/auth/login (AuthController),
                        // where the response cookie is guaranteed to reach the client.
                        .sessionFixation(fixation -> fixation.none())
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(
                                "/api/auth/**",
                                "/actuator/health",
                                "/actuator/info",
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/api-docs/**",
                                "/v3/api-docs/**").permitAll()
                        .anyRequest().authenticated()
                )
                // Without an explicit entry point Spring Security falls back to
                // Http403ForbiddenEntryPoint for anonymous requests. The frontend distinguishes
                // "not logged in" (401) from "forbidden" (403), so pin it to 401.
                .exceptionHandling(ex -> ex.authenticationEntryPoint(unauthorizedEntryPoint()))
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .logout(AbstractHttpConfigurer::disable)
                .addFilterBefore(new SessionAuthenticationFilter(), UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public AuthenticationEntryPoint unauthorizedEntryPoint() {
        return new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED);
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource(WebCorsProperties corsProperties) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(corsProperties.allowedOrigins());
        config.setAllowedMethods(corsProperties.allowedMethods());
        config.setAllowedHeaders(corsProperties.allowedHeaders());
        config.setAllowCredentials(corsProperties.allowCredentials());
        config.setMaxAge(corsProperties.maxAge());

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    /**
     * Spring Session's cookie serializer — kept so that re-enabling Spring Session JDBC yields the
     * same cookie contract (name, path, SameSite, httpOnly).
     *
     * <p><strong>This bean is inert today.</strong> It is only consumed by Spring Session's
     * {@code CookieHttpSessionIdResolver}; with the auto-configuration off, Tomcat issues the cookie
     * and {@code server.servlet.session.cookie.*} in {@code application.yml} is the effective
     * control. Both must agree on {@link #SESSION_COOKIE_NAME}.</p>
     */
    @Bean
    public CookieSerializer cookieSerializer() {
        DefaultCookieSerializer serializer = new DefaultCookieSerializer();
        serializer.setCookieName(SESSION_COOKIE_NAME);
        serializer.setCookiePath("/");
        serializer.setUseSecureCookie(false); // true in production behind HTTPS
        serializer.setSameSite("Lax");
        serializer.setUseHttpOnlyCookie(true);
        return serializer;
    }
}

