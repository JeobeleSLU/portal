package com.bitlag.portal.controller;

import com.bitlag.portal.config.SecurityConfig;
import com.bitlag.portal.config.WebCorsProperties;
import com.bitlag.portal.dto.ApiResponse;
import com.bitlag.portal.dto.CurriculumCourseDto;
import com.bitlag.portal.dto.CurriculumDataDto;
import com.bitlag.portal.dto.CurriculumPanelDto;
import com.bitlag.portal.dto.CurriculumTermDto;
import com.bitlag.portal.dto.DashboardDataDto;
import com.bitlag.portal.dto.GradeRecordDto;
import com.bitlag.portal.dto.GradesDataDto;
import com.bitlag.portal.dto.ScheduleDataDto;
import com.bitlag.portal.dto.SoaDataDto;
import com.bitlag.portal.dto.StudentStatusDto;
import com.bitlag.portal.entity.GradeStatus;
import com.bitlag.portal.entity.Student;
import com.bitlag.portal.exception.ModuleUnavailableException;
import com.bitlag.portal.service.CurrentStudentService;
import com.bitlag.portal.service.PortalQueryService;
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

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Web slice for {@link ModuleController}: asserts the {@code {data, meta}} envelope shape the
 * frontend codes against — including the typed <em>empty</em> payloads of the feature-flagged
 * schedule/SOA modules ({@code data.entries=[]}, {@code data.ledger=null}, {@code meta.stale=true})
 * — and that a feature-flagged module answers 501 as RFC7807 {@code ProblemDetail}.
 */
@WebMvcTest(ModuleController.class)
@Import(SecurityConfig.class)
@EnableConfigurationProperties(WebCorsProperties.class)
@ActiveProfiles("test")
class ModuleControllerTest {

    private static final String SEMESTER = "FIRST SEMESTER, 2026-2027";

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CurrentStudentService currentStudentService;

    @MockitoBean
    private PortalQueryService queryService;

    @BeforeEach
    void setUp() {
        when(currentStudentService.requireCurrentStudent()).thenReturn(Student.builder()
                .id(1L)
                .idNumber("2023-12345")
                .fullName("JEOBELE M. CEDEÑO")
                .build());
    }

    @Test
    @DisplayName("GET /api/grades returns the {data,meta} envelope with data.records[]")
    void gradesReturnsEnvelope() throws Exception {
        Instant fetchedAt = Instant.now();
        GradesDataDto payload = new GradesDataDto(List.of(new GradeRecordDto(
                10L, "9659", "IT 411", new BigDecimal("3.0"), "1.50", "1.25", "1.20", "1.20",
                "30-30-40", GradeStatus.GRADED, null)), "2026-12-15");
        when(queryService.grades(eq(1L), isNull()))
                .thenReturn(ApiResponse.ok(payload, SEMESTER, fetchedAt));

        mockMvc.perform(get("/api/grades").with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.records[0].classCode").value("9659"))
                .andExpect(jsonPath("$.data.records[0].courseNumber").value("IT 411"))
                .andExpect(jsonPath("$.data.records[0].units").value(3.0))
                .andExpect(jsonPath("$.data.records[0].gradeStatus").value("GRADED"))
                .andExpect(jsonPath("$.data.completionDeadline").value("2026-12-15"))
                .andExpect(jsonPath("$.meta.semesterLabel").value(SEMESTER))
                .andExpect(jsonPath("$.meta.fetchedAt").exists())
                .andExpect(jsonPath("$.meta.stale").value(false));
    }

    @Test
    @DisplayName("Curriculum serialises the isCompleted flag under its contract name")
    void curriculumSerialisesIsCompleted() throws Exception {
        CurriculumDataDto payload = new CurriculumDataDto(List.of(new CurriculumPanelDto(
                1L, "BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY", "2018-2019", 1,
                List.of(new CurriculumTermDto(2L, "First Year, First Semester", 0,
                        List.of(new CurriculumCourseDto(3L, "IT 111", "INTRODUCTION TO COMPUTING",
                                new BigDecimal("3.0"), true)))))));
        when(queryService.curriculum(eq(1L), isNull()))
                .thenReturn(ApiResponse.ok(payload, SEMESTER, Instant.now()));

        mockMvc.perform(get("/api/curriculum").with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.panels[0].panelOrder").value(1))
                .andExpect(jsonPath("$.data.panels[0].terms[0].courses[0].courseNumber").value("IT 111"))
                .andExpect(jsonPath("$.data.panels[0].terms[0].courses[0].isCompleted").value(true));
    }

    @Test
    @DisplayName("Dashboard serialises the isEnrolled flag under its contract name")
    void dashboardSerialisesIsEnrolled() throws Exception {
        DashboardDataDto payload = new DashboardDataDto(List.of(), List.of(),
                new StudentStatusDto(9L, "CURRENTLY ENROLLED THIS FIRST SEMESTER", true, "BSIT 4"));
        when(queryService.dashboard(eq(1L), isNull()))
                .thenReturn(ApiResponse.ok(payload, SEMESTER, Instant.now()));

        mockMvc.perform(get("/api/dashboard").with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status.isEnrolled").value(true))
                .andExpect(jsonPath("$.data.status.programYear").value("BSIT 4"))
                .andExpect(jsonPath("$.data.announcements").isArray());
    }

    @Test
    @DisplayName("GET /api/schedule serialises the typed empty payload as data.entries[] + stale meta")
    void scheduleSerialisesTypedEmptyPayload() throws Exception {
        when(queryService.schedule(eq(1L), isNull()))
                .thenReturn(ApiResponse.ok(new ScheduleDataDto(List.of()), SEMESTER, null));

        mockMvc.perform(get("/api/schedule").with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.entries").isArray())
                .andExpect(jsonPath("$.data.entries").isEmpty())
                .andExpect(jsonPath("$.meta.semesterLabel").value(SEMESTER))
                .andExpect(jsonPath("$.meta.fetchedAt").doesNotExist())
                .andExpect(jsonPath("$.meta.stale").value(true));
    }

    @Test
    @DisplayName("GET /api/soa serialises the typed empty payload as data.ledger=null + stale meta")
    void soaSerialisesTypedEmptyPayload() throws Exception {
        when(queryService.soa(eq(1L), isNull()))
                .thenReturn(ApiResponse.ok(new SoaDataDto(null), SEMESTER, null));

        mockMvc.perform(get("/api/soa").with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.ledger").value(nullValue()))
                .andExpect(jsonPath("$.meta.semesterLabel").value(SEMESTER))
                .andExpect(jsonPath("$.meta.fetchedAt").doesNotExist())
                .andExpect(jsonPath("$.meta.stale").value(true));
    }

    @Test
    @DisplayName("GET /api/schedule answers 501 ProblemDetail while the module flag is off")
    void scheduleIsNotImplementedWhenDisabled() throws Exception {
        when(queryService.schedule(eq(1L), isNull())).thenThrow(new ModuleUnavailableException("schedule"));

        mockMvc.perform(get("/api/schedule").with(user("student").roles("STUDENT")))
                .andExpect(status().isNotImplemented())
                .andExpect(jsonPath("$.type").value(containsString("module-not-available")))
                .andExpect(jsonPath("$.title").value("Module Not Available"))
                .andExpect(jsonPath("$.status").value(501));
    }

    @Test
    @DisplayName("GET /api/soa answers 501 ProblemDetail while the module flag is off")
    void soaIsNotImplementedWhenDisabled() throws Exception {
        when(queryService.soa(eq(1L), isNull())).thenThrow(new ModuleUnavailableException("soa"));

        mockMvc.perform(get("/api/soa").with(user("student").roles("STUDENT")))
                .andExpect(status().isNotImplemented())
                .andExpect(jsonPath("$.type").value(containsString("module-not-available")))
                .andExpect(jsonPath("$.title").value("Module Not Available"))
                .andExpect(jsonPath("$.status").value(501));
    }

    @Test
    @DisplayName("Module endpoints answer 401 without a session")
    void modulesRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/grades"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/soa"))
                .andExpect(status().isUnauthorized());
    }
}
