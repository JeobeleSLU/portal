package com.bitlag.portal.controller;

import com.bitlag.portal.dto.DevLoginRequest;
import com.bitlag.portal.dto.MeResponse;
import com.bitlag.portal.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Login bypass for the seeded demo account. Authenticates directly against the locally seeded
 * demo account instead of the legacy portal — no network call, no cookie jar, no password check.
 *
 * <p><strong>Special account.</strong> The seeded demo student ({@code 0000-0001} / "Demo
 * Student" / BSIT) is seeded under every profile by {@link com.bitlag.portal.config.DataInitializer},
 * so this endpoint exists in dev and prod alike. Use it to inspect the frontend as the demo
 * student without an iSLU account:
 * {@code POST /api/auth/dev-login} with body {@code { "idNumber": "0000-0001" }}.
 */
@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication (demo)", description = "Login bypass for the seeded demo account")
@RequiredArgsConstructor
public class DevAuthController {

    private final AuthService authService;

    /**
     * Log in as the seeded demo student without touching the legacy portal. The session is
     * populated exactly as {@link com.bitlag.portal.controller.AuthController#login} does, so
     * {@code GET /api/me} and all module endpoints work immediately afterwards.
     */
    @PostMapping("/dev-login")
    @Operation(summary = "Log in as the seeded demo student")
    public MeResponse devLogin(@Valid @RequestBody DevLoginRequest request, HttpServletRequest httpRequest) {
        HttpSession session = httpRequest.getSession(true);
        httpRequest.changeSessionId();
        return authService.devLogin(request.idNumber(), session);
    }
}
