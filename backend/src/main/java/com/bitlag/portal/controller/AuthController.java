package com.bitlag.portal.controller;

import com.bitlag.portal.dto.LoginRequest;
import com.bitlag.portal.dto.MeResponse;
import com.bitlag.portal.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Login against the legacy portal and logout (which also drops the legacy cookie jar). */
@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication", description = "Legacy portal session lifecycle")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    /**
     * Authenticates against the legacy portal. The container creates the {@code SESSION} cookie;
     * the response body mirrors {@code GET /api/me} so the client can render the shell at once.
     *
     * <p>The session id is rotated exactly once here — the anonymous → authenticated transition —
     * which is the last moment a client reliably stores the cookie it is handed. Every later
     * request must keep the same id: server-side callers (Next.js Server Components) forward the
     * browser's cookie and cannot persist a rotated one. See the {@code sessionFixation(none())}
     * block in {@link com.bitlag.portal.config.SecurityConfig}.</p>
     */
    @PostMapping("/login")
    @Operation(summary = "Log in with legacy portal credentials")
    public MeResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest httpRequest) {
        HttpSession session = httpRequest.getSession(true);
        httpRequest.changeSessionId();
        return authService.login(request, session);
    }

    /** Invalidates the portal session and expires the session cookie. Idempotent. */
    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Log out and clear the portal session")
    public void logout(HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        authService.logout(httpRequest.getSession(false), httpResponse);
    }
}
