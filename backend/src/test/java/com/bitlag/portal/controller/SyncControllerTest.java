package com.bitlag.portal.controller;

import com.bitlag.portal.config.SecurityConfig;
import com.bitlag.portal.config.WebCorsProperties;
import com.bitlag.portal.dto.SyncResponse;
import com.bitlag.portal.dto.SyncRunDto;
import com.bitlag.portal.dto.SyncStatusResponse;
import com.bitlag.portal.entity.Student;
import com.bitlag.portal.service.CurrentStudentService;
import com.bitlag.portal.sync.SyncService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;

import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Web slice for {@link SyncController}.
 *
 * <p>Also proves the CSRF exemption for {@code /api/**}: the {@code POST} below must reach the
 * controller without a CSRF token, otherwise it would answer 403.</p>
 */
@WebMvcTest(SyncController.class)
@Import(SecurityConfig.class)
@EnableConfigurationProperties(WebCorsProperties.class)
@ActiveProfiles("test")
class SyncControllerTest {

    private static final String SEMESTER = "FIRST SEMESTER, 2026-2027";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private SyncService syncService;

    @MockitoBean
    private CurrentStudentService currentStudentService;

    @BeforeEach
    void setUp() {
        when(currentStudentService.requireCurrentStudent()).thenReturn(Student.builder()
                .id(1L)
                .idNumber("2023-12345")
                .fullName("JEOBELE M. CEDEÑO")
                .build());
    }

    @Test
    @DisplayName("POST /api/sync reaches the service without a CSRF token and returns the run")
    void syncAllReturnsRun() throws Exception {
        when(syncService.syncAll(eq(1L), anyString()))
                .thenReturn(new SyncResponse(7L, "COMPLETED", List.of("dashboard", "grades")));

        mockMvc.perform(post("/api/sync").with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.syncRunId").value(7))
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.modulesSynced[0]").value("dashboard"));
    }

    @Test
    @DisplayName("GET /api/sync/status serialises isSyncing and the nested run")
    void statusSerialisesIsSyncing() throws Exception {
        Instant startedAt = Instant.parse("2026-11-25T09:30:00Z");
        when(syncService.status(1L)).thenReturn(new SyncStatusResponse(
                new SyncRunDto(5L, 1L, SEMESTER, startedAt, startedAt.plusSeconds(30), "COMPLETED",
                        List.of("dashboard", "grades"), null),
                false));

        mockMvc.perform(get("/api/sync/status").with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isSyncing").value(false))
                .andExpect(jsonPath("$.lastSyncRun.id").value(5))
                .andExpect(jsonPath("$.lastSyncRun.studentId").value(1))
                .andExpect(jsonPath("$.lastSyncRun.status").value("COMPLETED"))
                .andExpect(jsonPath("$.lastSyncRun.modulesSynced[1]").value("grades"))
                .andExpect(jsonPath("$.lastSyncRun.errorMessage").doesNotExist());
    }

    @Test
    @DisplayName("Sync endpoints answer 401 without a session")
    void syncRequiresAuthentication() throws Exception {
        mockMvc.perform(post("/api/sync")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/sync/status")).andExpect(status().isUnauthorized());
    }
}
