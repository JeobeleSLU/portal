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
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Dev-only login bypass. Authenticates directly against the locally seeded demo account instead
 * of the legacy portal — no network call, no cookie jar, no password check.
 *
 * <p>Only active under the {@code dev} profile, so this endpoint never exists in production.
 * Use it to develop the frontend against a seeded database without an iSLU account:
 * {@code POST /api/auth/dev-login} with body {@code { "idNumber": "0000-0001" }}.
 */
@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication (dev)", description = "Dev-only login bypass for the seeded demo account")
@Profile("dev")
@RequiredArgsConstructor
public class DevAuthController {

    private final AuthService authService;

    /**
     * Log in as the seeded demo student without touching the legacy portal. The session is
     * populated exactly as {@link com.bitlag.portal.controller.AuthController#login} does, so
     * {@code GET /api/me} and all module endpoints work immediately afterwards.
     */
    @PostMapping("/dev-login")
    @Operation(summary = "Dev-only: log in as the seeded demo student")
    public MeResponse devLogin(@Valid @RequestBody DevLoginRequest request, HttpServletRequest httpRequest) {
        HttpSession session = httpRequest.getSession(true);
        httpRequest.changeSessionId();
        return authService.devLogin(request.idNumber(), session);
    }
}
