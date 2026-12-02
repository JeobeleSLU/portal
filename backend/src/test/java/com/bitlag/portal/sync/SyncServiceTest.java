package com.bitlag.portal.sync;

import com.bitlag.portal.config.LegacyPortalProperties;
import com.bitlag.portal.dto.SyncResponse;
import com.bitlag.portal.entity.AnnouncementEntity;
import com.bitlag.portal.entity.AttendanceRecordEntity;
import com.bitlag.portal.entity.CurriculumCourseEntity;
import com.bitlag.portal.entity.CurriculumPanelEntity;
import com.bitlag.portal.entity.CurriculumTermEntity;
import com.bitlag.portal.entity.DeanListEntryEntity;
import com.bitlag.portal.entity.GradeRecordEntity;
import com.bitlag.portal.entity.ScheduleEntryEntity;
import com.bitlag.portal.entity.SoaLedgerEntity;
import com.bitlag.portal.entity.SoaLineItemEntity;
import com.bitlag.portal.entity.Student;
import com.bitlag.portal.entity.StudentStatusEntity;
import com.bitlag.portal.entity.SyncRunEntity;
import com.bitlag.portal.entity.SyncStatus;
import com.bitlag.portal.entity.TranscriptCourseEntity;
import com.bitlag.portal.entity.TranscriptTermEntity;
import com.bitlag.portal.exception.LegacyPortalUnavailableException;
import com.bitlag.portal.integration.legacy.client.LegacyHttpClient;
import com.bitlag.portal.integration.legacy.dto.Announcement;
import com.bitlag.portal.integration.legacy.dto.AttendanceClass;
import com.bitlag.portal.integration.legacy.dto.AttendanceData;
import com.bitlag.portal.integration.legacy.dto.AttendanceRecord;
import com.bitlag.portal.integration.legacy.dto.AttendanceType;
import com.bitlag.portal.integration.legacy.dto.CurriculumCourse;
import com.bitlag.portal.integration.legacy.dto.CurriculumData;
import com.bitlag.portal.integration.legacy.dto.CurriculumPanel;
import com.bitlag.portal.integration.legacy.dto.CurriculumTerm;
import com.bitlag.portal.integration.legacy.dto.DashboardData;
import com.bitlag.portal.integration.legacy.dto.DeanListEntry;
import com.bitlag.portal.integration.legacy.dto.GradeRecord;
import com.bitlag.portal.integration.legacy.dto.GradeStatus;
import com.bitlag.portal.integration.legacy.dto.GradesData;
import com.bitlag.portal.integration.legacy.dto.SoaData;
import com.bitlag.portal.integration.legacy.dto.SoaLedger;
import com.bitlag.portal.integration.legacy.dto.SoaLineItem;
import com.bitlag.portal.integration.legacy.dto.StudentStatus;
import com.bitlag.portal.integration.legacy.dto.TranscriptCourse;
import com.bitlag.portal.integration.legacy.dto.TranscriptData;
import com.bitlag.portal.integration.legacy.dto.TranscriptTerm;
import com.bitlag.portal.integration.legacy.parser.AttendanceParser;
import com.bitlag.portal.integration.legacy.parser.CurriculumParser;
import com.bitlag.portal.integration.legacy.parser.GradesParser;
import com.bitlag.portal.integration.legacy.parser.HomeParser;
import com.bitlag.portal.integration.legacy.parser.ScheduleParser;
import com.bitlag.portal.integration.legacy.parser.SoaParser;
import com.bitlag.portal.integration.legacy.parser.TranscriptParser;
import com.bitlag.portal.repository.AnnouncementRepository;
import com.bitlag.portal.repository.AttendanceRecordRepository;
import com.bitlag.portal.repository.CurriculumCourseRepository;
import com.bitlag.portal.repository.CurriculumPanelRepository;
import com.bitlag.portal.repository.CurriculumTermRepository;
import com.bitlag.portal.repository.DeanListEntryRepository;
import com.bitlag.portal.repository.GradeRecordRepository;
import com.bitlag.portal.repository.ScheduleEntryRepository;
import com.bitlag.portal.repository.SoaLedgerRepository;
import com.bitlag.portal.repository.SoaLineItemRepository;
import com.bitlag.portal.repository.StudentRepository;
import com.bitlag.portal.repository.StudentStatusRepository;
import com.bitlag.portal.repository.SyncRunRepository;
import com.bitlag.portal.repository.TranscriptCourseRepository;
import com.bitlag.portal.repository.TranscriptTermRepository;
import com.bitlag.portal.service.SemesterLabelResolver;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.data.jpa.repository.JpaRepository;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.atLeast;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Unit tests for {@link SyncService} with mocked HTTP client, parsers and repositories.
 *
 * <p>Verifies the sync invariants: a single {@code fetchedAt} shared by every persisted row,
 * children referencing the persisted parents, the {@code modulesSynced} audit trail, and that a
 * failing module leaves the run {@code FAILED} while rethrowing the original exception.</p>
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class SyncServiceTest {

    private static final long STUDENT_ID = 1L;
    private static final String SESSION_ID = "session-1";
    private static final String SEMESTER = "FIRST SEMESTER, 2026-2027";
    private static final String BASE_URL = "http://legacy.test";

    @Mock
    private LegacyHttpClient legacyHttpClient;
    @Mock
    private HomeParser homeParser;
    @Mock
    private GradesParser gradesParser;
    @Mock
    private AttendanceParser attendanceParser;
    @Mock
    private TranscriptParser transcriptParser;
    @Mock
    private CurriculumParser curriculumParser;
    @Mock
    private ScheduleParser scheduleParser;
    @Mock
    private SoaParser soaParser;
    @Mock
    private SemesterLabelResolver semesterLabelResolver;

    @Mock
    private StudentRepository studentRepository;
    @Mock
    private SyncRunRepository syncRunRepository;
    @Mock
    private AnnouncementRepository announcementRepository;
    @Mock
    private DeanListEntryRepository deanListEntryRepository;
    @Mock
    private StudentStatusRepository studentStatusRepository;
    @Mock
    private GradeRecordRepository gradeRecordRepository;
    @Mock
    private AttendanceRecordRepository attendanceRecordRepository;
    @Mock
    private TranscriptTermRepository transcriptTermRepository;
    @Mock
    private TranscriptCourseRepository transcriptCourseRepository;
    @Mock
    private CurriculumPanelRepository curriculumPanelRepository;
    @Mock
    private CurriculumTermRepository curriculumTermRepository;
    @Mock
    private CurriculumCourseRepository curriculumCourseRepository;
    @Mock
    private ScheduleEntryRepository scheduleEntryRepository;
    @Mock
    private SoaLedgerRepository soaLedgerRepository;
    @Mock
    private SoaLineItemRepository soaLineItemRepository;

    private SyncService syncService;
    private Student student;

    @BeforeEach
    void setUp() {
        student = Student.builder()
                .id(STUDENT_ID)
                .idNumber("2023-12345")
                .fullName("OLD NAME")
                .program("BSIT 3")
                .curriculumTerm("SECOND SEMESTER, 2025-2026")
                .build();

        when(studentRepository.findById(STUDENT_ID)).thenReturn(Optional.of(student));
        when(studentRepository.save(any(Student.class))).thenAnswer(inv -> inv.getArgument(0));

        when(syncRunRepository.save(any(SyncRunEntity.class))).thenAnswer(inv -> {
            SyncRunEntity run = inv.getArgument(0);
            if (run.getId() == null) {
                run.setId(42L);
            }
            return run;
        });

        when(legacyHttpClient.getCookieJar(SESSION_ID)).thenReturn(new LegacyHttpClient.UserCookieJar());
        when(legacyHttpClient.get(anyString(), any())).thenReturn(homePage());
        when(semesterLabelResolver.resolve(any())).thenReturn(SEMESTER);

        when(homeParser.getPath()).thenReturn("/students/home");
        when(gradesParser.getPath()).thenReturn("/students/grades");
        when(attendanceParser.getPath()).thenReturn("/students/attendance");
        when(transcriptParser.getPath()).thenReturn("/students/transcript");
        when(curriculumParser.getPath()).thenReturn("/students/curriculum");
        when(scheduleParser.getPath()).thenReturn("/students/classsched");
        when(soaParser.getPath()).thenReturn("/students/soa");

        when(homeParser.parse(any(), any())).thenReturn(dashboardData());
        when(gradesParser.parse(any(), any())).thenReturn(gradesData());
        when(attendanceParser.parse(any(), any())).thenReturn(attendanceData());
        when(transcriptParser.parse(any(), any())).thenReturn(transcriptData());
        when(curriculumParser.parse(any(), any())).thenReturn(curriculumData());

        syncService = newSyncService(false, false);
    }

    private SyncService newSyncService(boolean scheduleEnabled, boolean soaEnabled) {
        return new SyncService(
                legacyHttpClient, properties(scheduleEnabled, soaEnabled),
                homeParser, gradesParser, attendanceParser, transcriptParser, curriculumParser,
                scheduleParser, soaParser, semesterLabelResolver,
                studentRepository, syncRunRepository,
                announcementRepository, deanListEntryRepository, studentStatusRepository,
                gradeRecordRepository, attendanceRecordRepository,
                transcriptTermRepository, transcriptCourseRepository,
                curriculumPanelRepository, curriculumTermRepository, curriculumCourseRepository,
                scheduleEntryRepository, soaLedgerRepository, soaLineItemRepository);
    }

    @Test
    @DisplayName("syncAll persists one coherent snapshot shared by every module")
    void syncAllPersistsOneSnapshot() {
        List<AnnouncementEntity> announcements = stubSaveAll(announcementRepository, 100);
        List<DeanListEntryEntity> deanList = stubSaveAll(deanListEntryRepository, 110);
        List<StudentStatusEntity> statuses = stubSaveAll(studentStatusRepository, 120);
        List<GradeRecordEntity> grades = stubSaveAll(gradeRecordRepository, 200);
        List<AttendanceRecordEntity> attendance = stubSaveAll(attendanceRecordRepository, 300);
        List<TranscriptTermEntity> terms = stubSaveAll(transcriptTermRepository, 500);
        List<TranscriptCourseEntity> transcriptCourses = stubSaveAll(transcriptCourseRepository, 900);
        List<CurriculumPanelEntity> panels = stubSaveAll(curriculumPanelRepository, 700);
        List<CurriculumTermEntity> curriculumTerms = stubSaveAll(curriculumTermRepository, 750);
        List<CurriculumCourseEntity> curriculumCourses = stubSaveAll(curriculumCourseRepository, 800);

        SyncResponse response = syncService.syncAll(STUDENT_ID, SESSION_ID);

        // --- audit ---
        assertThat(response.syncRunId()).isEqualTo(42L);
        assertThat(response.status()).isEqualTo("COMPLETED");
        assertThat(response.modulesSynced())
                .containsExactly("dashboard", "grades", "attendance", "transcript", "curriculum");

        // --- exactly one fetchedAt across every persisted row ---
        List<Object> rows = new ArrayList<>();
        rows.addAll(announcements);
        rows.addAll(deanList);
        rows.addAll(statuses);
        rows.addAll(grades);
        rows.addAll(attendance);
        rows.addAll(terms);
        rows.addAll(transcriptCourses);
        rows.addAll(panels);
        rows.addAll(curriculumTerms);
        rows.addAll(curriculumCourses);

        assertThat(rows).isNotEmpty();
        Set<Instant> timestamps = new HashSet<>();
        for (Object row : rows) {
            assertThat(readGetter(row, "getSemesterLabel")).isEqualTo(SEMESTER);
            timestamps.add((Instant) readGetter(row, "getFetchedAt"));
        }
        assertThat(timestamps).hasSize(1);
        assertThat(timestamps.iterator().next()).isNotNull();

        // --- children reference the persisted parents ---
        assertThat(transcriptCourses).hasSize(2);
        assertThat(transcriptCourses).allSatisfy(course ->
                assertThat(course.getTerm()).isSameAs(terms.get(0)));
        assertThat(curriculumTerms).hasSize(1);
        assertThat(curriculumTerms).allSatisfy(term ->
                assertThat(term.getPanel()).isSameAs(panels.get(0)));
        assertThat(curriculumCourses).hasSize(2);
        assertThat(curriculumCourses).allSatisfy(course ->
                assertThat(course.getTerm()).isSameAs(curriculumTerms.get(0)));

        // --- legacy values were normalised, not thrown on ---
        assertThat(grades).hasSize(2);
        assertThat(grades.get(0).getUnits()).isEqualByComparingTo("3.0");
        assertThat(grades.get(0).getGradeStatus())
                .isEqualTo(com.bitlag.portal.entity.GradeStatus.GRADED);
        assertThat(attendance).hasSize(2);
        assertThat(attendance.get(1).getAttendanceType())
                .isEqualTo(com.bitlag.portal.entity.AttendanceType.LATE);
        assertThat(transcriptCourses.get(1).getGradeStatus())
                .isEqualTo(com.bitlag.portal.entity.GradeStatus.IN_PROGRESS);

        // --- student profile refreshed from the dashboard ---
        assertThat(student.getFullName()).isEqualTo("JEOBELE M. CEDEÑO");
        assertThat(student.getCurriculumTerm()).isEqualTo(SEMESTER);
        assertThat(syncService.isSyncing(STUDENT_ID)).isFalse();
    }

    @Test
    @DisplayName("A failing module marks the run FAILED and rethrows the original exception")
    void failingModuleMarksRunFailed() {
        when(gradesParser.parse(any(), any()))
                .thenThrow(new LegacyPortalUnavailableException("portal down"));

        assertThatThrownBy(() -> syncService.syncAll(STUDENT_ID, SESSION_ID))
                .isInstanceOf(LegacyPortalUnavailableException.class)
                .hasMessageContaining("portal down");

        ArgumentCaptor<SyncRunEntity> captor = ArgumentCaptor.forClass(SyncRunEntity.class);
        verify(syncRunRepository, atLeast(2)).save(captor.capture());
        SyncRunEntity run = captor.getValue();

        assertThat(run.getStatus()).isEqualTo(SyncStatus.FAILED);
        assertThat(run.getErrorMessage()).contains("portal down");
        assertThat(run.getModulesSynced()).isEqualTo("dashboard");
        assertThat(run.getCompletedAt()).isNotNull();
        assertThat(syncService.isSyncing(STUDENT_ID)).isFalse();
    }

    @Test
    @DisplayName("syncModule persists only the requested module")
    void syncModulePersistsOnlyRequestedModule() {
        List<GradeRecordEntity> grades = stubSaveAll(gradeRecordRepository, 200);

        SyncResponse response = syncService.syncModule(STUDENT_ID, SESSION_ID, "grades");

        assertThat(response.status()).isEqualTo("COMPLETED");
        assertThat(response.modulesSynced()).containsExactly("grades");
        assertThat(grades).hasSize(2);
        verify(announcementRepository, never()).saveAll(any());
        verify(transcriptTermRepository, never()).saveAll(any());
    }

    @Test
    @DisplayName("syncModule rejects unknown and disabled modules")
    void syncModuleRejectsUnknownAndDisabledModules() {
        assertThatThrownBy(() -> syncService.syncModule(STUDENT_ID, SESSION_ID, "cafeteria"))
                .isInstanceOf(com.bitlag.portal.exception.ValidationException.class);
        assertThatThrownBy(() -> syncService.syncModule(STUDENT_ID, SESSION_ID, "soa"))
                .isInstanceOf(com.bitlag.portal.exception.ModuleUnavailableException.class);
    }

    @Test
    @DisplayName("Enabling the schedule/soa flags adds those modules to a full sync")
    void syncAllWithFeatureFlagsEnabled() {
        syncService = newSyncService(true, true);
        when(scheduleParser.parse(any(), any())).thenReturn(scheduleData());
        when(soaParser.parse(any(), any())).thenReturn(soaData());

        List<ScheduleEntryEntity> scheduleEntries = stubSaveAll(scheduleEntryRepository, 1000);
        SoaLedgerEntity savedLedger = SoaLedgerEntity.builder().id(1200L).build();
        when(soaLedgerRepository.save(any(SoaLedgerEntity.class))).thenReturn(savedLedger);
        List<SoaLineItemEntity> lineItems = stubSaveAll(soaLineItemRepository, 1300);

        SyncResponse response = syncService.syncAll(STUDENT_ID, SESSION_ID);

        assertThat(response.modulesSynced()).containsExactly(
                "dashboard", "grades", "attendance", "transcript", "curriculum", "schedule", "soa");
        assertThat(scheduleEntries).hasSize(1);
        assertThat(lineItems).hasSize(1);
        // The line item must hang off the persisted ledger header.
        assertThat(lineItems.get(0).getLedger()).isSameAs(savedLedger);
    }

    // ---------------------------------------------------------------------
    // Fixtures
    // ---------------------------------------------------------------------

    private static LegacyPortalProperties properties(boolean scheduleEnabled, boolean soaEnabled) {
        return new LegacyPortalProperties(
                new LegacyPortalProperties.Legacy(BASE_URL, "/portalauth", 1000, 1000, 0, "test-agent", 0, 0),
                new LegacyPortalProperties.Modules(
                        new LegacyPortalProperties.ModuleFlag(scheduleEnabled),
                        new LegacyPortalProperties.ModuleFlag(soaEnabled)));
    }

    private static Document homePage() {
        return Jsoup.parse("<html><body><div id=\"mws-searchbox\"><l><strong>"
                + SEMESTER + "</strong></l></div></body></html>");
    }

    private static DashboardData dashboardData() {
        return new DashboardData(
                "JEOBELE M. CEDEÑO",
                "9659",
                "BSIT 4",
                SEMESTER,
                new StudentStatus("CURRENTLY ENROLLED BSIT 4", true, "BSIT 4"),
                List.of(new DeanListEntry("FIRST SEMESTER, 2025-2026", "BSIT 3", "1.50000", "1")),
                List.of(new Announcement("Enrollment for 2nd semester is open", "/announcements/1", 0)));
    }

    private static GradesData gradesData() {
        return new GradesData(SEMESTER, List.of(
                new GradeRecord("9659", "IT 411", "3.0", "1.50", "1.25", "1.20", "1.20", "30-30-40",
                        GradeStatus.GRADED, null, "2026-12-15"),
                new GradeRecord("9660", "IT 412", "3.0", "Evaluate faculty first", null, null, null, null,
                        GradeStatus.PENDING_EVALUATION, "http://legacy.test/students/evaluation?cc=9660",
                        null)),
                List.of(),
                "Deadline: 15 December 2026");
    }

    private static AttendanceData attendanceData() {
        return new AttendanceData(SEMESTER, List.of(new AttendanceClass("9659", "IT PROJECT 2", List.of(
                new AttendanceRecord(LocalDate.parse("2026-11-10"), null, null, "Unexcused", AttendanceType.ABSENT),
                new AttendanceRecord(LocalDate.parse("2026-11-12"), null, null, null, AttendanceType.LATE)))));
    }

    private static TranscriptData transcriptData() {
        return new TranscriptData(SEMESTER, List.of(
                new TranscriptTerm("FIRST SEMESTER, 2025-2026", 1, List.of(
                        new TranscriptCourse("IT 411", "IT PROJECT 2", "1.50", "3.0", GradeStatus.GRADED),
                        new TranscriptCourse("IT 412", "IT RESOURCE MANAGEMENT", "(In Progress)", "3.0",
                                GradeStatus.IN_PROGRESS)))));
    }

    private static CurriculumData curriculumData() {
        return new CurriculumData(SEMESTER, List.of(
                new CurriculumPanel("BSIT", "2018-2019", 1, List.of(
                        new CurriculumTerm("FIRST YEAR, FIRST SEMESTER", 1, List.of(
                                new CurriculumCourse("IT 111", "INTRODUCTION TO COMPUTING", "3.0", true),
                                new CurriculumCourse("IT 112", "PROGRAMMING 1", "3.0", false)))))));
    }

    private static com.bitlag.portal.integration.legacy.dto.ScheduleData scheduleData() {
        return new com.bitlag.portal.integration.legacy.dto.ScheduleData(SEMESTER, List.of(
                new com.bitlag.portal.integration.legacy.dto.ScheduleEntry("IT 411", "IT PROJECT 2", "MONDAY",
                        java.time.LocalTime.of(8, 0), java.time.LocalTime.of(9, 30),
                        "Room 301", "BALDOVINO, BRITANNY M.")));
    }

    private static SoaData soaData() {
        return new SoaData(SEMESTER,
                new SoaLedger(new BigDecimal("12345.67"), "PHP", LocalDate.parse("2026-11-30")),
                List.of(new SoaLineItem("Tuition fee", new BigDecimal("10000.00"),
                        LocalDate.parse("2026-12-15"), "UNPAID")));
    }

    // ---------------------------------------------------------------------
    // Mock helpers
    // ---------------------------------------------------------------------

    /**
     * Stubs {@code saveAll} to behave like a database: assigns sequential ids, records the
     * arguments and returns the same instances (so parent references stay observable).
     */
    private static <T> List<T> stubSaveAll(JpaRepository<T, Long> repository, long firstId) {
        List<T> captured = new ArrayList<>();
        when(repository.saveAll(anyList())).thenAnswer(invocation -> {
            List<T> entities = invocation.getArgument(0);
            AtomicLong next = new AtomicLong(firstId);
            for (T entity : entities) {
                setId(entity, next.getAndIncrement());
                captured.add(entity);
            }
            return entities;
        });
        return captured;
    }

    private static void setId(Object entity, long id) {
        try {
            entity.getClass().getMethod("setId", Long.class).invoke(entity, id);
        } catch (ReflectiveOperationException ex) {
            throw new IllegalStateException("Cannot assign an id to " + entity.getClass().getName(), ex);
        }
    }

    private static Object readGetter(Object target, String getterName) {
        try {
            return target.getClass().getMethod(getterName).invoke(target);
        } catch (ReflectiveOperationException ex) {
            throw new IllegalStateException("Cannot read " + getterName + " on "
                    + target.getClass().getName(), ex);
        }
    }
}
