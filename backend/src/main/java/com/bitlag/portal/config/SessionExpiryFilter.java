package com.bitlag.portal.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/***
 * Filter to detect legacy session expiry and convert to 401 with specific header.
 * When the legacy portal returns a login page or 302 to login, we treat it as session expired.
 */
public class SessionExpiryFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain filterChain) throws ServletException, IOException {
        filterChain.doFilter(request, response);
        // Note: Actual legacy session expiry detection happens in LegacyHttpClient
        // when it receives a login page HTML or 302 to login URL.
        // This filter is a placeholder for any additional response processing.
    }
}
