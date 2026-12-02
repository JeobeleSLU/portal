package com.bitlag.portal.controller;

import com.bitlag.portal.config.LegacyPortalProperties;
import com.bitlag.portal.entity.ScheduleEntryEntity;
import com.bitlag.portal.entity.SoaLedgerEntity;
import com.bitlag.portal.entity.SoaLineItemEntity;
import com.bitlag.portal.entity.Student;
import com.bitlag.portal.repository.ScheduleEntryRepository;
import com.bitlag.portal.repository.SoaLedgerRepository;
import com.bitlag.portal.repository.SoaLineItemRepository;
import com.bitlag.portal.repository.StudentRepository;
import com.bitlag.portal.service.AuthService;
import com.bitlag.portal.service.CurrentStudentService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Proves the schedule and SOA modules are served end-to-end once their feature flags are on.
 *
 * <p>Unlike {@link ModuleControllerTest} — a web slice with a mocked
 * {@code PortalQueryService}, which cannot see a flag at all — this test boots the real
 * application context (H2, real {@code PortalQueryService} and real repositories) with both flags
 * pinned to {@code true}, so the whole chain
 * {@code flag → requireEnabled → repository → DTO → {data, meta}} is exercised:</p>
 *
 * <ul>
 *   <li>{@code GET /api/schedule} answers <strong>200</strong> (never 501) with
 *       {@code data.entries=[]} and {@code meta.stale=true} when nothing has been synced;</li>
 *   <li>{@code GET /api/soa} answers <strong>200</strong> with {@code data.ledger=null} and
 *       {@code meta.stale=true}.</li>
 * </ul>
 *
 * <p>Only identity resolution is mocked: {@link CurrentStudentService} is replaced so the request
 * does not need a real portal session. Everything below it is the production wiring.</p>
 */
@SpringBootTest(properties = {
        "portal.modules.schedule.enabled=true",
        "portal.modules.soa.enabled=true"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ModuleEndpointsFlagEnabledTest {

    private static final String SEMESTER = "FIRST SEMESTER, 2026-2027";
    private static final String ID_NUMBER = "2023-12345";

    @Autowired
    private MockMvc mockMvc;

    /** The bean bound from {@code portal.modules.*.enabled}. */
    @Autowired
    private LegacyPortalProperties properties;

    @Autowired
    private AuthService authService;

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private ScheduleEntryRepository scheduleEntryRepository;

    @Autowired
    private SoaLedgerRepository soaLedgerRepository;

    @Autowired
    private SoaLineItemRepository soaLineItemRepository;

    @MockitoBean
    private CurrentStudentService currentStudentService;

    private Student student;

    @BeforeEach
    void setUp() {
        // A persisted student makes resolveSemester() deterministic: the snapshot queries are
        // addressed with (studentId, curriculumTerm) and find no rows, i.e. "never synced yet".
        student = studentRepository.findByIdNumber(ID_NUMBER)
                .orElseGet(() -> studentRepository.save(Student.builder()
                        .idNumber(ID_NUMBER)
                        .fullName("TEST STUDENT")
                        .program("BSIT 4")
                        .curriculumTerm(SEMESTER)
                        .build()));

        when(currentStudentService.requireCurrentStudent()).thenReturn(student);
    }

    @Test
    @DisplayName("Both module flags bind to enabled from configuration")
    void flagsBindToEnabled() {
        assertThat(properties.modules().schedule().enabled()).isTrue();
        assertThat(properties.modules().soa().enabled()).isTrue();
    }

    @Test
    @DisplayName("GET /api/schedule answers 200 with data.entries=[] and meta.stale=true, not 501")
    void scheduleIsServedWhenEnabled() throws Exception {
        mockMvc.perform(get("/api/schedule").with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.entries").isArray())
                .andExpect(jsonPath("$.data.entries").isEmpty())
                .andExpect(jsonPath("$.meta.semesterLabel").value(SEMESTER))
                .andExpect(jsonPath("$.meta.fetchedAt").doesNotExist())
                .andExpect(jsonPath("$.meta.stale").value(true));
    }

    @Test
    @DisplayName("GET /api/soa answers 200 with data.ledger=null and meta.stale=true, not 501")
    void soaIsServedWhenEnabled() throws Exception {
        mockMvc.perform(get("/api/soa").with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.ledger").value(nullValue()))
                .andExpect(jsonPath("$.meta.semesterLabel").value(SEMESTER))
                .andExpect(jsonPath("$.meta.fetchedAt").doesNotExist())
                .andExpect(jsonPath("$.meta.stale").value(true));
    }

    @Test
    @DisplayName("An explicit ?semester= is honoured instead of the stored curriculum term")
    void explicitSemesterParamIsHonoured() throws Exception {
        mockMvc.perform(get("/api/schedule")
                        .param("semester", "SECOND SEMESTER, 2025-2026")
                        .with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.entries").isEmpty())
                .andExpect(jsonPath("$.meta.semesterLabel").value("SECOND SEMESTER, 2025-2026"));
    }

    @Test
    @DisplayName("Enabling the flags advertises both capabilities to the frontend")
    void capabilitiesAreAdvertised() {
        assertThat(authService.capabilities()).contains("dashboard", "schedule", "soa");
    }

    /**
     * Closes the gap where every other test only ever saw an empty payload: with real rows
     * persisted, the full read path is exercised — {@code PortalQueryService} → {@code PortalMapper}
     * → JSON. {@code @Transactional} keeps the rows out of the other tests' snapshots.
     */
    @Test
    @Transactional
    @DisplayName("with rows persisted, both endpoints return the mapped snapshot, not an empty payload")
    void servesPersistedRows() throws Exception {
        Instant fetchedAt = Instant.now();

        scheduleEntryRepository.save(ScheduleEntryEntity.builder()
                .student(student)
                .semesterLabel(SEMESTER)
                .fetchedAt(fetchedAt)
                .courseCode("IT 411")
                .courseTitle("IT PROJECT 2")
                .dayOfWeek("Tuesday")
                .timeStart(LocalTime.of(17, 30))
                .timeEnd(LocalTime.of(18, 30))
                .room("ONLINE")
                .instructor(null)
                .build());

        SoaLedgerEntity ledger = soaLedgerRepository.save(SoaLedgerEntity.builder()
                .student(student)
                .semesterLabel(SEMESTER)
                .fetchedAt(fetchedAt)
                .totalBalance(new BigDecimal("21165.00"))
                .currency("PHP")
                .asOfDate(LocalDate.of(2026, 11, 26))
                .build());
        soaLineItemRepository.save(SoaLineItemEntity.builder()
                .student(student)
                .semesterLabel(SEMESTER)
                .fetchedAt(fetchedAt)
                .ledger(ledger)
                .description("TUITION FEE")
                .amount(new BigDecimal("3690.00"))
                .dueDate(LocalDate.of(2026, 9, 16))
                .status("NOT PAID")
                .build());

        mockMvc.perform(get("/api/schedule").with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.entries", hasSize(1)))
                .andExpect(jsonPath("$.data.entries[0].courseCode").value("IT 411"))
                .andExpect(jsonPath("$.data.entries[0].dayOfWeek").value("Tuesday"))
                .andExpect(jsonPath("$.data.entries[0].room").value("ONLINE"))
                .andExpect(jsonPath("$.meta.stale").value(false));

        mockMvc.perform(get("/api/soa").with(user("student").roles("STUDENT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.ledger.currency").value("PHP"))
                .andExpect(jsonPath("$.data.ledger.totalBalance").value(21165.00))
                .andExpect(jsonPath("$.data.ledger.lineItems", hasSize(1)))
                .andExpect(jsonPath("$.data.ledger.lineItems[0].description").value("TUITION FEE"))
                .andExpect(jsonPath("$.data.ledger.lineItems[0].status").value("NOT PAID"));
    }
}
