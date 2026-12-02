package com.bitlag.portal.controller;

import com.bitlag.portal.dto.MeResponse;
import com.bitlag.portal.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Identity of the currently authenticated student and the modules the UI may render. */
@RestController
@RequestMapping("/api")
@Tag(name = "Session", description = "Current student and capabilities")
@RequiredArgsConstructor
public class MeController {

    private final AuthService authService;

    @GetMapping("/me")
    @Operation(summary = "Current student, semester and enabled capabilities")
    public MeResponse me(HttpServletRequest httpRequest) {
        return authService.currentMe(httpRequest.getSession(false));
    }
}
