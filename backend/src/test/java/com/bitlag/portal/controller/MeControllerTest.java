package com.bitlag.portal.controller;

import com.bitlag.portal.config.SecurityConfig;
import com.bitlag.portal.config.WebCorsProperties;
import com.bitlag.portal.dto.MeResponse;
import com.bitlag.portal.exception.LegacySessionExpiredException;
import com.bitlag.portal.service.AuthService;
import com.bitlag.portal.service.CurrentStudentService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Web slice for {@link MeController}.
 *
 * <p>The real {@link SecurityConfig} is imported so the assertions cover the actual filter chain:
 * an anonymous call must answer <strong>401</strong> (the entry point is pinned to
 * {@code HttpStatusEntryPoint(UNAUTHORIZED)}), not the 403 Spring Security would otherwise use.</p>
 */
@WebMvcTest(MeController.class)
@Import(SecurityConfig.class)
@EnableConfigurationProperties(WebCorsProperties.class)
@ActiveProfiles("test")
class MeControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CurrentStudentService currentStudentService;

    @MockitoBean
    private AuthService authService;

    @Test
    @DisplayName("GET /api/me without a portal session answers 401")
    void meIsUnauthorizedWhenAnonymous() throws Exception {
        when(currentStudentService.requireCurrentStudent())
                .thenThrow(new LegacySessionExpiredException("No authenticated portal session"));
        when(authService.currentMe(any()))
                .thenThrow(new LegacySessionExpiredException("No authenticated portal session"));

        mockMvc.perform(get("/api/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("GET /api/me returns the session projection when authenticated")
    void meReturnsSessionProjection() throws Exception {
        when(authService.currentMe(any())).thenReturn(new MeResponse(
                "2023-12345",
                "JEOBELE M. CEDEÑO",
                "BSIT 4",
                "FIRST SEMESTER, 2026-2027",
                List.of("dashboard", "grades", "attendance", "transcript", "curriculum")));

        mockMvc.perform(get("/api/me").with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.idNumber").value("2023-12345"))
                .andExpect(jsonPath("$.name").value("JEOBELE M. CEDEÑO"))
                .andExpect(jsonPath("$.program").value("BSIT 4"))
                .andExpect(jsonPath("$.semesterLabel").value("FIRST SEMESTER, 2026-2027"))
                .andExpect(jsonPath("$.capabilities.length()").value(5));
    }
}
