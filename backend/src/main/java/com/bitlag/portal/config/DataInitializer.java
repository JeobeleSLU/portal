package com.bitlag.portal.config;

import com.bitlag.portal.entity.AnnouncementEntity;
import com.bitlag.portal.entity.AttendanceRecordEntity;
import com.bitlag.portal.entity.AttendanceType;
import com.bitlag.portal.entity.CurriculumCourseEntity;
import com.bitlag.portal.entity.CurriculumPanelEntity;
import com.bitlag.portal.entity.CurriculumTermEntity;
import com.bitlag.portal.entity.DeanListEntryEntity;
import com.bitlag.portal.entity.GradeRecordEntity;
import com.bitlag.portal.entity.GradeStatus;
import com.bitlag.portal.entity.ScheduleEntryEntity;
import com.bitlag.portal.entity.SoaLedgerEntity;
import com.bitlag.portal.entity.SoaLineItemEntity;
import com.bitlag.portal.entity.Student;
import com.bitlag.portal.entity.StudentStatusEntity;
import com.bitlag.portal.entity.SyncRunEntity;
import com.bitlag.portal.entity.SyncStatus;
import com.bitlag.portal.entity.TranscriptCourseEntity;
import com.bitlag.portal.entity.TranscriptTermEntity;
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
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Seeds a complete demo snapshot set on startup so the frontend can be inspected against a
 * database without an iSLU account.
 *
 * <p>Active under every profile by default (controlled by {@code portal.demo.seeded-account.enabled};
 * defaults to {@code true}). The {@code test} profile used by {@code PortalApplicationTests} never
 * loads this bean because that property defaults to {@code false} there, so the H2 schema stays
 * empty and the context-load test remains a pure wiring check.</p>
 *
 * <p>Seeding is skipped when the demo student already exists, so restarting the container never
 * duplicates rows. Drop the {@code mysql_data} volume to force a re-seed.</p>
 *
 * <p>Three invariants keep the seeded rows visible through {@code PortalQueryService}:</p>
 * <ol>
 *   <li>{@code Student.curriculumTerm} must be <em>exactly</em> the {@code semester_label} written on
 *       every snapshot row. {@code PortalQueryService.resolveSemester} falls back to
 *       {@code Student.curriculumTerm} when the request omits {@code ?semester=}, and
 *       {@code findSnapshot} filters on {@code semesterLabel = :semesterLabel}. A mismatch makes
 *       every module answer with an empty payload.</li>
 *   <li>All rows of one snapshot share a single {@code fetchedAt}; {@code findLatestFetchedAt} and
 *       {@code findSnapshot} both match that value exactly.</li>
 *   <li>{@code fetchedAt} is {@code Instant.now()}. {@code ApiResponse.STALE_AFTER} is four hours,
 *       so a hard-coded past timestamp would render every module as {@code meta.stale=true}.</li>
 * </ol>
 *
 * <p>Seeding is skipped when the demo student already exists, so restarting the container never
 * duplicates rows. Drop the {@code mysql_data} volume to force a re-seed.</p>
 */
@Component
@ConditionalOnProperty(
        name = "portal.demo.seeded-account.enabled",
        havingValue = "true",
        matchIfMissing = true)
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    /** Demo student id number. */
    static final String DEMO_ID_NUMBER = "0000-0001";

    /**
     * Active semester. {@code Student.curriculumTerm} is {@code length = 50} in the mapping and
     * {@code AuthService.CURRICULUM_TERM_MAX} is 50, so this label must stay within that bound.
     */
    static final String DEMO_SEMESTER = "FIRST SEMESTER, 2026-2027";

    private static final String DEMO_PROGRAM = "BSIT";

    /** Prior academic terms replayed into the transcript snapshot. */
    private static final List<String> PAST_TERMS = List.of(
            "FIRST SEMESTER, 2023-2024",
            "SECOND SEMESTER, 2023-2024",
            "FIRST SEMESTER, 2024-2025",
            "SECOND SEMESTER, 2024-2025",
            "FIRST SEMESTER, 2025-2026",
            "SECOND SEMESTER, 2025-2026");

    private final StudentRepository studentRepository;
    private final AnnouncementRepository announcementRepository;
    private final DeanListEntryRepository deanListEntryRepository;
    private final StudentStatusRepository studentStatusRepository;
    private final GradeRecordRepository gradeRecordRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final ScheduleEntryRepository scheduleEntryRepository;
    private final TranscriptTermRepository transcriptTermRepository;
    private final TranscriptCourseRepository transcriptCourseRepository;
    private final CurriculumPanelRepository curriculumPanelRepository;
    private final CurriculumTermRepository curriculumTermRepository;
    private final CurriculumCourseRepository curriculumCourseRepository;
    private final SoaLedgerRepository soaLedgerRepository;
    private final SoaLineItemRepository soaLineItemRepository;
    private final SyncRunRepository syncRunRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (studentRepository.findByIdNumber(DEMO_ID_NUMBER).isPresent()) {
            log.info("Demo data already present for {} ({}); skipping seed",
                    DEMO_ID_NUMBER, DEMO_SEMESTER);
            return;
        }

        Instant fetchedAt = Instant.now();
        Student student = studentRepository.save(Student.builder()
                .idNumber(DEMO_ID_NUMBER)
                .fullName("Demo Student")
                .program(DEMO_PROGRAM)
                .curriculumTerm(DEMO_SEMESTER)
                .build());

        seedDashboard(student, fetchedAt);
        seedGrades(student, fetchedAt);
        seedAttendance(student, fetchedAt);
        seedSchedule(student, fetchedAt);
        seedTranscript(student, fetchedAt);
        seedCurriculum(student, fetchedAt);
        seedSoa(student, fetchedAt);
        seedSyncRun(student, fetchedAt);

        log.info("Seeded demo data for {} ({}) with semester '{}'",
                student.getFullName(), DEMO_ID_NUMBER, DEMO_SEMESTER);
    }

    // ---------------------------------------------------------------------
    // Dashboard: announcements + Dean's List + enrollment status
    // ---------------------------------------------------------------------

    private void seedDashboard(Student student, Instant fetchedAt) {
        List<String> titles = List.of(
                "List of Electronic Resources for AY 2026-2027",
                "Schedule of Examinations, First Semester AY 2026-2027",
                "SLU Academic Calendar (AY 2026-2027)");
        List<AnnouncementEntity> announcements = new ArrayList<>();
        for (int i = 0; i < titles.size(); i++) {
            announcements.add(AnnouncementEntity.builder()
                    .student(student)
                    .semesterLabel(DEMO_SEMESTER)
                    .fetchedAt(fetchedAt)
                    .title(titles.get(i))
                    .linkUrl("https://www.slu.edu.ph/")
                    .displayOrder(i)
                    .build());
        }
        announcementRepository.saveAll(announcements);

        List<DeanListEntryEntity> deanList = List.of(
                deanList(student, fetchedAt, "FIRST SEMESTER, 2023-2024", "BSIT 1", "88.6956", "309.5"),
                deanList(student, fetchedAt, "SECOND SEMESTER, 2023-2024", "BSIT 1", "87.1034", "448.5"),
                deanList(student, fetchedAt, "FIRST SEMESTER, 2024-2025", "BSIT 2", "88.9000", "261"),
                deanList(student, fetchedAt, "SECOND SEMESTER, 2024-2025", "BSIT 2", "87.6896", "349"),
                deanList(student, fetchedAt, "FIRST SEMESTER, 2025-2026", "BSIT 3", "87.3076", "350.5"));
        deanListEntryRepository.saveAll(deanList);

        studentStatusRepository.save(StudentStatusEntity.builder()
                .student(student)
                .semesterLabel(DEMO_SEMESTER)
                .fetchedAt(fetchedAt)
                .statusText("CURRENTLY ENROLLED THIS " + DEMO_SEMESTER + " IN " + DEMO_PROGRAM + " 4.")
                .enrolled(true)
                .programYear(DEMO_PROGRAM + " 4")
                .build());
    }

    private static DeanListEntryEntity deanList(Student student, Instant fetchedAt, String semester,
                                                String courseAndYear, String average, String rank) {
        return DeanListEntryEntity.builder()
                .student(student)
                .semesterLabel(DEMO_SEMESTER)
                .fetchedAt(fetchedAt)
                .semester(semester)
                .courseAndYear(courseAndYear)
                .average(new BigDecimal(average))
                .classRank(rank)
                .build();
    }

    // ---------------------------------------------------------------------
    // Grades: current semester, all pending faculty evaluation
    // ---------------------------------------------------------------------

    private void seedGrades(Student student, Instant fetchedAt) {
        // Faculty-evaluation deadline; PortalMapper.earliestDeadline surfaces the minimum of these.
        LocalDate deadline = LocalDate.now().plusDays(14);
        List<GradeRecordEntity> records = List.of(
                grade(student, fetchedAt, "IT411-A", "IT 411", "3.0", "1.50", "1.75", null, deadline),
                grade(student, fetchedAt, "IT412-A", "IT 412", "3.0", "1.25", "1.25", null, deadline),
                grade(student, fetchedAt, "FL1-A", "FOR LANG 1", "3.0", "1.75", "1.50", null, deadline),
                grade(student, fetchedAt, "ITE14-A", "ITE 14", "3.0", "1.50", "1.75", null, deadline),
                grade(student, fetchedAt, "ITE30-A", "ITE 30", "3.0", "1.00", "1.25", null, deadline),
                grade(student, fetchedAt, "CFE106A-A", "CFE 106A", "2.0", "1.25", "1.50", null, deadline));
        gradeRecordRepository.saveAll(records);
    }

    private static GradeRecordEntity grade(Student student, Instant fetchedAt, String classCode,
                                           String courseNumber, String units, String prelim,
                                           String midterm, String finalGrade, LocalDate deadline) {
        return GradeRecordEntity.builder()
                .student(student)
                .semesterLabel(DEMO_SEMESTER)
                .fetchedAt(fetchedAt)
                .classCode(classCode)
                .courseNumber(courseNumber)
                .units(new BigDecimal(units))
                .prelimGrade(prelim)
                .midtermGrade(midterm)
                .tentativeFinalGrade(midterm)
                .finalGrade(finalGrade)
                .weights("PRELIM 30% / MIDTERM 30% / FINAL 40%")
                // Current-semester grades are withheld until the student completes the evaluation.
                .gradeStatus(GradeStatus.PENDING_EVALUATION)
                .evaluationUrl("/api/legacy/evaluation?class=" + classCode)
                .completionDeadline(deadline)
                .build();
    }

    // ---------------------------------------------------------------------
    // Attendance: one absence, one late, one already settled
    // ---------------------------------------------------------------------

    private void seedAttendance(Student student, Instant fetchedAt) {
        LocalDate today = LocalDate.now();

        attendanceRecordRepository.saveAll(List.of(
                AttendanceRecordEntity.builder()
                        .student(student)
                        .semesterLabel(DEMO_SEMESTER)
                        .fetchedAt(fetchedAt)
                        .classCode("IT411-A")
                        .courseTitle("IT PROJECT 2")
                        .absenceDate(today.minusDays(9))
                        .attendanceType(AttendanceType.ABSENT)
                        .remarks("Unfiled leave; submit the excuse letter to the dean's office.")
                        .build(),
                AttendanceRecordEntity.builder()
                        .student(student)
                        .semesterLabel(DEMO_SEMESTER)
                        .fetchedAt(fetchedAt)
                        .classCode("CFE106A-A")
                        .courseTitle("CFE 106A")
                        .absenceDate(today.minusDays(4))
                        .dateClaimed(today.minusDays(2))
                        .attendanceType(AttendanceType.LATE)
                        .remarks("Arrived 10 minutes late; already acknowledged with the instructor.")
                        .build(),
                AttendanceRecordEntity.builder()
                        .student(student)
                        .semesterLabel(DEMO_SEMESTER)
                        .fetchedAt(fetchedAt)
                        .classCode("ITE30-A")
                        .courseTitle("ITE 30")
                        .absenceDate(today.minusDays(21))
                        .dateDropped(today.minusDays(15))
                        .attendanceType(AttendanceType.ABSENT)
                        .remarks("Resolved: dropped after the make-up session.")
                        .build()));
    }

    // ---------------------------------------------------------------------
    // Schedule (feature flagged: portal.modules.schedule.enabled)
    // ---------------------------------------------------------------------

    private void seedSchedule(Student student, Instant fetchedAt) {
        scheduleEntryRepository.saveAll(List.of(
                schedule(student, fetchedAt, "IT 411", "IT PROJECT 2", "Monday",
                        LocalTime.of(17, 30), LocalTime.of(19, 0), "M315", "Prof. A. Bautista"),
                schedule(student, fetchedAt, "IT 411", "IT PROJECT 2", "Wednesday",
                        LocalTime.of(17, 30), LocalTime.of(19, 0), "M315", "Prof. A. Bautista"),
                schedule(student, fetchedAt, "IT 412", "SYSTEMS INTEGRATION", "Tuesday",
                        LocalTime.of(7, 30), LocalTime.of(9, 0), "M210", "Prof. R. Dela Cruz"),
                schedule(student, fetchedAt, "CFE 106A", "CFE 106A", "Thursday",
                        LocalTime.of(9, 0), LocalTime.of(10, 30), "A102", "Prof. M. Santos"),
                schedule(student, fetchedAt, "ITE 14", "DATA STRUCTURES", "Friday",
                        LocalTime.of(13, 0), LocalTime.of(14, 30), "M118", "Prof. J. Ramos")));
    }

    private static ScheduleEntryEntity schedule(Student student, Instant fetchedAt, String courseCode,
                                                String courseTitle, String day, LocalTime start,
                                                LocalTime end, String room, String instructor) {
        return ScheduleEntryEntity.builder()
                .student(student)
                .semesterLabel(DEMO_SEMESTER)
                .fetchedAt(fetchedAt)
                .courseCode(courseCode)
                .courseTitle(courseTitle)
                .dayOfWeek(day)
                .timeStart(start)
                .timeEnd(end)
                .room(room)
                .instructor(instructor)
                .build();
    }

    // ---------------------------------------------------------------------
    // Transcript: prior terms with earned grades
    // ---------------------------------------------------------------------

    private void seedTranscript(Student student, Instant fetchedAt) {
        int order = 0;
        for (String termLabel : PAST_TERMS) {
            TranscriptTermEntity term = transcriptTermRepository.save(TranscriptTermEntity.builder()
                    .student(student)
                    .semesterLabel(DEMO_SEMESTER)
                    .fetchedAt(fetchedAt)
                    .termLabel(termLabel)
                    .termOrder(order++)
                    .build());

            transcriptCourseRepository.saveAll(List.of(
                    transcriptCourse(student, fetchedAt, term, "COMPUTER PROGRAMMING 1 (LEC)", "1.75", "2.0"),
                    transcriptCourse(student, fetchedAt, term, "COMPUTER PROGRAMMING 1 (LAB)", "1.50", "1.0"),
                    transcriptCourse(student, fetchedAt, term, "MATHEMATICS IN THE MODERN WORLD", "1.25", "3.0"),
                    transcriptCourse(student, fetchedAt, term, "UNDERSTANDING THE SELF", "1.50", "3.0")));
        }
    }

    private static TranscriptCourseEntity transcriptCourse(Student student, Instant fetchedAt,
                                                          TranscriptTermEntity term, String title,
                                                          String grade, String units) {
        return TranscriptCourseEntity.builder()
                .student(student)
                .semesterLabel(DEMO_SEMESTER)
                .fetchedAt(fetchedAt)
                .term(term)
                .courseNumber(title)
                .descriptiveTitle(title)
                .grade(grade)
                .units(new BigDecimal(units))
                .gradeStatus(GradeStatus.GRADED)
                .build();
    }

    // ---------------------------------------------------------------------
    // Curriculum: one panel, two terms, a partly completed checklist
    // ---------------------------------------------------------------------

    private void seedCurriculum(Student student, Instant fetchedAt) {
        CurriculumPanelEntity panel = curriculumPanelRepository.save(CurriculumPanelEntity.builder()
                .student(student)
                .semesterLabel(DEMO_SEMESTER)
                .fetchedAt(fetchedAt)
                .programName("BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY")
                .curriculumTerm("FIRST SEMESTER, 2018-2019")
                .panelOrder(0)
                .build());

        CurriculumTermEntity first = curriculumTermRepository.save(CurriculumTermEntity.builder()
                .student(student)
                .semesterLabel(DEMO_SEMESTER)
                .fetchedAt(fetchedAt)
                .panel(panel)
                .termLabel("First Year, First Semester")
                .termOrder(0)
                .build());

        CurriculumTermEntity second = curriculumTermRepository.save(CurriculumTermEntity.builder()
                .student(student)
                .semesterLabel(DEMO_SEMESTER)
                .fetchedAt(fetchedAt)
                .panel(panel)
                .termLabel("First Year, Second Semester")
                .termOrder(1)
                .build());

        curriculumCourseRepository.saveAll(List.of(
                curriculumCourse(student, fetchedAt, first, "COMPUTER PROGRAMMING 1 (LEC)", "2.0", true),
                curriculumCourse(student, fetchedAt, first, "COMPUTER PROGRAMMING 1 (LAB)", "1.0", true),
                curriculumCourse(student, fetchedAt, first, "UNDERSTANDING THE SELF", "3.0", true),
                curriculumCourse(student, fetchedAt, second, "COMPUTER PROGRAMMING 2", "3.0", false),
                curriculumCourse(student, fetchedAt, second, "DISCRETE MATHEMATICS", "3.0", false)));
    }

    private static CurriculumCourseEntity curriculumCourse(Student student, Instant fetchedAt,
                                                           CurriculumTermEntity term, String description,
                                                           String units, boolean completed) {
        return CurriculumCourseEntity.builder()
                .student(student)
                .semesterLabel(DEMO_SEMESTER)
                .fetchedAt(fetchedAt)
                .term(term)
                .courseNumber(description)
                .courseDescription(description)
                .units(new BigDecimal(units))
                .completed(completed)
                .build();
    }

    // ---------------------------------------------------------------------
    // Statement of accounts (feature flagged: portal.modules.soa.enabled)
    // ---------------------------------------------------------------------

    private void seedSoa(Student student, Instant fetchedAt) {
        LocalDate asOf = LocalDate.now();
        SoaLedgerEntity ledger = soaLedgerRepository.save(SoaLedgerEntity.builder()
                .student(student)
                .semesterLabel(DEMO_SEMESTER)
                .fetchedAt(fetchedAt)
                .totalBalance(new BigDecimal("21165.00"))
                .currency("PHP")
                .asOfDate(asOf)
                .build());

        soaLineItemRepository.saveAll(List.of(
                soaLine(student, fetchedAt, ledger, "BEGINNING BALANCE", "0.00", null, null),
                soaLine(student, fetchedAt, ledger, "TUITION FEE", "18500.00",
                        asOf.plusDays(10), "NOT PAID"),
                soaLine(student, fetchedAt, ledger, "OTHER FEES", "2665.00",
                        asOf.plusDays(10), "NOT PAID"),
                soaLine(student, fetchedAt, ledger, "Pymt BDO-08.03.26", "-10.00", null, "PAID"),
                soaLine(student, fetchedAt, ledger, "ENDING BALANCE", "21165.00", null, null)));
    }

    private static SoaLineItemEntity soaLine(Student student, Instant fetchedAt, SoaLedgerEntity ledger,
                                             String description, String amount, LocalDate dueDate,
                                             String status) {
        return SoaLineItemEntity.builder()
                .student(student)
                .semesterLabel(DEMO_SEMESTER)
                .fetchedAt(fetchedAt)
                .ledger(ledger)
                .description(description)
                .amount(new BigDecimal(amount))
                .dueDate(dueDate)
                .status(status)
                .build();
    }

    // ---------------------------------------------------------------------
    // Sync audit row
    // ---------------------------------------------------------------------

    private void seedSyncRun(Student student, Instant fetchedAt) {
        syncRunRepository.save(SyncRunEntity.builder()
                .student(student)
                .semesterLabel(DEMO_SEMESTER)
                .startedAt(fetchedAt)
                .completedAt(fetchedAt)
                .status(SyncStatus.COMPLETED)
                .modulesSynced("dashboard,grades,attendance,schedule,transcript,curriculum,soa")
                .build());
    }
}
