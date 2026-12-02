package com.bitlag.portal.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Establishes the {@code SecurityContext} from the portal session.
 *
 * <p>The wrapper authenticates against the legacy portal, not against a local user store, so the
 * only durable proof of identity is {@link SessionKeys#PORTAL_STUDENT_ID} in the (JDBC-backed)
 * HTTP session. When that attribute is present and no authentication has been set yet, a
 * {@link PortalPrincipal} with {@code ROLE_STUDENT} is published.</p>
 *
 * <p>The filter never throws and never short-circuits: requests without a portal session fall
 * through to {@code AuthorizationFilter}, which produces the 401 via the configured
 * {@code AuthenticationEntryPoint}.</p>
 */
public class SessionAuthenticationFilter extends OncePerRequestFilter {

    /** Authority granted to every authenticated portal session. */
    public static final String ROLE_STUDENT = "ROLE_STUDENT";

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain filterChain) throws ServletException, IOException {
        try {
            if (SecurityContextHolder.getContext().getAuthentication() == null) {
                authenticateFromSession(request);
            }
        } catch (RuntimeException ex) {
            // A broken/deserialised session attribute must not fail the request; the request
            // simply stays anonymous.
            SecurityContextHolder.clearContext();
        }
        filterChain.doFilter(request, response);
    }

    private void authenticateFromSession(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session == null) {
            return;
        }
        Object attribute = session.getAttribute(SessionKeys.PORTAL_STUDENT_ID);
        if (!(attribute instanceof Long studentId)) {
            return;
        }

        // The legacy id number is deliberately not duplicated into the session: the row is always
        // addressable by primary key, and AuthService reads idNumber/program from the student row.
        PortalPrincipal principal = new PortalPrincipal(studentId, null);

        UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                principal,
                null,
                List.of(new SimpleGrantedAuthority(ROLE_STUDENT)));
        authentication.setDetails(new PortalAuthenticationDetails(session.getId()));

        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
    }

    /**
     * Marker detail carrying the HTTP session id (used to reach the legacy cookie jar).
     *
     * <p>{@code Serializable} is required, not optional: with Spring Session JDBC the
     * {@code SecurityContext} is written to the session as a serialised BLOB, and a non-serialisable
     * detail made every session save fail with
     * {@code NotSerializableException: PortalAuthenticationDetails} (HTTP 500 on any
     * authenticated request).</p>
     */
    public record PortalAuthenticationDetails(String sessionId) implements java.io.Serializable {
    }
}
