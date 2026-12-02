package com.bitlag.portal.sync;

import com.bitlag.portal.config.LegacyPortalProperties;
import com.bitlag.portal.dto.SyncResponse;
import com.bitlag.portal.dto.SyncRunDto;
import com.bitlag.portal.dto.SyncStatusResponse;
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
import com.bitlag.portal.exception.LegacySessionExpiredException;
import com.bitlag.portal.exception.ModuleUnavailableException;
import com.bitlag.portal.exception.ValidationException;
import com.bitlag.portal.integration.legacy.client.LegacyHttpClient;
import com.bitlag.portal.integration.legacy.dto.AttendanceClass;
import com.bitlag.portal.integration.legacy.dto.AttendanceData;
import com.bitlag.portal.integration.legacy.dto.CurriculumCourse;
import com.bitlag.portal.integration.legacy.dto.CurriculumData;
import com.bitlag.portal.integration.legacy.dto.CurriculumPanel;
import com.bitlag.portal.integration.legacy.dto.CurriculumTerm;
import com.bitlag.portal.integration.legacy.dto.DashboardData;
import com.bitlag.portal.integration.legacy.dto.DeanListEntry;
import com.bitlag.portal.integration.legacy.dto.GradeRecord;
import com.bitlag.portal.integration.legacy.dto.GradesData;
import com.bitlag.portal.integration.legacy.dto.ScheduleData;
import com.bitlag.portal.integration.legacy.dto.SoaData;
import com.bitlag.portal.integration.legacy.dto.SoaLedger;
import com.bitlag.portal.integration.legacy.dto.SoaLineItem;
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
import com.bitlag.portal.mapper.PortalMapper;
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
import lombok.RequiredArgsConstructor;
import org.jsoup.nodes.Document;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Orchestrates a sync: fetch legacy pages → parse → persist one consistent snapshot.
 *
 * <p>Key invariants:</p>
 * <ul>
 *   <li><strong>One {@code fetchedAt} per run.</strong> Every row of every module written by a run
 *       shares the same {@link Instant}, so {@code findLatestFetchedAt} + {@code findSnapshot}
 *       address exactly one snapshot.</li>
 *   <li><strong>One semester label per run</strong>, taken from the dashboard page
 *       ({@code #mws-searchbox l strong}).</li>
 *   <li><strong>One run at a time per student</strong> (in-memory guard, single instance).</li>
 *   <li>A failing module marks the {@code sync_run} {@code FAILED} and the original exception is
 *       rethrown so the HTTP status stays correct.</li>
 * </ul>
 *
 * <p>The sync path is intentionally <em>not</em> wrapped in one transaction: each module commits
 * independently so a late failure does not discard earlier modules and the {@code FAILED} audit row
 * survives the rollback.</p>
 */
@Service
@RequiredArgsConstructor
public class SyncService {

    private static final Logger log = LoggerFactory.getLogger(SyncService.class);

    /** Modules without a feature flag; always part of a full sync. */
    private static final List<String> CORE_MODULES =
            List.of("dashboard", "grades", "attendance", "transcript", "curriculum");

    /** Every module name the API accepts. */
    private static final List<String> ALL_MODULES =
            List.of("dashboard", "grades", "attendance", "transcript", "curriculum", "schedule", "soa");

    private static final int ERROR_MESSAGE_MAX = 1000;

    private final LegacyHttpClient legacyHttpClient;
    private final LegacyPortalProperties properties;

    private final HomeParser homeParser;
    private final GradesParser gradesParser;
    private final AttendanceParser attendanceParser;
    private final TranscriptParser transcriptParser;
    private final CurriculumParser curriculumParser;
    private final ScheduleParser scheduleParser;
    private final SoaParser soaParser;
    private final SemesterLabelResolver semesterLabelResolver;

    private final StudentRepository studentRepository;
    private final SyncRunRepository syncRunRepository;
    private final AnnouncementRepository announcementRepository;
    private final DeanListEntryRepository deanListEntryRepository;
    private final StudentStatusRepository studentStatusRepository;
    private final GradeRecordRepository gradeRecordRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final TranscriptTermRepository transcriptTermRepository;
    private final TranscriptCourseRepository transcriptCourseRepository;
    private final CurriculumPanelRepository curriculumPanelRepository;
    private final CurriculumTermRepository curriculumTermRepository;
    private final CurriculumCourseRepository curriculumCourseRepository;
    private final ScheduleEntryRepository scheduleEntryRepository;
    private final SoaLedgerRepository soaLedgerRepository;
    private final SoaLineItemRepository soaLineItemRepository;

    /** Per-student in-flight guard; holds the ids of students with a sync currently running. */
    private final Set<Long> inFlight = ConcurrentHashMap.newKeySet();

    // ---------------------------------------------------------------------
    // Public API
    // ---------------------------------------------------------------------

    /** Syncs every enabled module for the student. */
    public SyncResponse syncAll(Long studentId, String sessionId) {
        return run(studentId, sessionId, enabledModules());
    }

    /**
     * Syncs a single module.
     *
     * @throws ValidationException       unknown module name (HTTP 400)
     * @throws ModuleUnavailableException module disabled by feature flag (HTTP 501)
     */
    public SyncResponse syncModule(Long studentId, String sessionId, String module) {
        String name = module == null ? "" : module.trim().toLowerCase(Locale.ROOT);
        if (!ALL_MODULES.contains(name)) {
            throw new ValidationException("Unknown module '%s'".formatted(module),
                    Map.of("module", "must be one of " + ALL_MODULES));
        }
        if (!isEnabled(name)) {
            throw new ModuleUnavailableException(name);
        }
        return run(studentId, sessionId, List.of(name));
    }

    /** @return {@code true} while a sync is running for the student */
    public boolean isSyncing(Long studentId) {
        return inFlight.contains(studentId);
    }

    /** Audit view used by {@code GET /api/sync/status}. */
    @Transactional(readOnly = true)
    public SyncStatusResponse status(Long studentId) {
        SyncRunDto lastRun = syncRunRepository
                .findTop1ByStudentIdOrderByStartedAtDesc(studentId)
                .map(PortalMapper::toSyncRunDto)
                .orElse(null);
        return new SyncStatusResponse(lastRun, isSyncing(studentId));
    }

    // ---------------------------------------------------------------------
    // Run orchestration
    // ---------------------------------------------------------------------

    private SyncResponse run(Long studentId, String sessionId, List<String> modules) {
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new LegacySessionExpiredException(
                        "Student %d from the session no longer exists".formatted(studentId)));

        if (!inFlight.add(studentId)) {
            throw new ValidationException("A sync is already running for this student",
                    Map.of("studentId", "sync already in progress"));
        }

        SyncRunEntity run = syncRunRepository.save(SyncRunEntity.builder()
                .student(student)
                .semesterLabel(storedSemester(student))
                .startedAt(Instant.now())
                .status(SyncStatus.RUNNING)
                .build());

        List<String> synced = new ArrayList<>();
        try {
            // A single timestamp shared by every persisted row of this run.
            Instant fetchedAt = Instant.now();
            LegacyHttpClient.UserCookieJar cookieJar = legacyHttpClient.getCookieJar(sessionId);

            // The dashboard page carries the semester label for the whole run, so it is always
            // fetched even when only one module was requested.
            Document homePage = fetch(homeParser.getPath(), cookieJar);
            String semesterLabel = semesterLabelResolver.resolve(homePage);
            run.setSemesterLabel(semesterLabel);

            if (modules.contains("dashboard")) {
                DashboardData dashboard = homeParser.parse(homePage, semesterLabel);
                student = updateStudentProfile(student, dashboard, semesterLabel);
                persistDashboard(student, semesterLabel, fetchedAt, dashboard);
                synced.add("dashboard");
            } else {
                student = updateStudentSemester(student, semesterLabel);
            }

            if (modules.contains("grades")) {
                GradesData grades = gradesParser.parse(fetch(gradesParser.getPath(), cookieJar), semesterLabel);
                persistGrades(student, semesterLabel, fetchedAt, grades);
                synced.add("grades");
            }

            if (modules.contains("attendance")) {
                AttendanceData attendance = attendanceParser.parse(
                        fetch(attendanceParser.getPath(), cookieJar), semesterLabel);
                persistAttendance(student, semesterLabel, fetchedAt, attendance);
                synced.add("attendance");
            }

            if (modules.contains("transcript")) {
                TranscriptData transcript = transcriptParser.parse(
                        fetch(transcriptParser.getPath(), cookieJar), semesterLabel);
                persistTranscript(student, semesterLabel, fetchedAt, transcript);
                synced.add("transcript");
            }

            if (modules.contains("curriculum")) {
                CurriculumData curriculum = curriculumParser.parse(
                        fetch(curriculumParser.getPath(), cookieJar), semesterLabel);
                persistCurriculum(student, semesterLabel, fetchedAt, curriculum);
                synced.add("curriculum");
            }

            if (modules.contains("schedule")) {
                ScheduleData schedule = scheduleParser.parse(
                        fetch(scheduleParser.getPath(), cookieJar), semesterLabel);
                int scheduleRows = persistSchedule(student, semesterLabel, fetchedAt, schedule);
                synced.add("schedule");
                // An empty result must be visible in the audit log: without a count it is
                // indistinguishable from a parser that silently produced nothing.
                log.info("Sync run {}: schedule persisted {} row(s)", run.getId(), scheduleRows);
            }

            if (modules.contains("soa")) {
                SoaData soa = soaParser.parse(fetch(soaParser.getPath(), cookieJar), semesterLabel);
                int soaRows = persistSoa(student, semesterLabel, fetchedAt, soa);
                synced.add("soa");
                log.info("Sync run {}: soa persisted {} row(s)", run.getId(), soaRows);
            }

            run.setStatus(SyncStatus.COMPLETED);
            run.setCompletedAt(Instant.now());
            run.setModulesSynced(String.join(",", synced));
            syncRunRepository.save(run);

            log.info("Sync run {} for student {} completed: {}", run.getId(), studentId, synced);
            return new SyncResponse(run.getId(), SyncStatus.COMPLETED.name(), List.copyOf(synced));
        } catch (RuntimeException ex) {
            markFailed(run, synced, ex);
            throw ex;
        } finally {
            inFlight.remove(studentId);
        }
    }

    private void markFailed(SyncRunEntity run, List<String> synced, RuntimeException ex) {
        try {
            run.setStatus(SyncStatus.FAILED);
            run.setCompletedAt(Instant.now());
            run.setModulesSynced(synced.isEmpty() ? null : String.join(",", synced));
            run.setErrorMessage(truncate(ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName(),
                    ERROR_MESSAGE_MAX));
            syncRunRepository.save(run);
        } catch (RuntimeException persistFailure) {
            // Never mask the original failure with an audit-write failure.
            log.error("Could not mark sync run {} as FAILED", run.getId(), persistFailure);
        }
        log.warn("Sync run {} failed: {}", run.getId(), ex.toString());
    }

    private Document fetch(String path, LegacyHttpClient.UserCookieJar cookieJar) {
        return legacyHttpClient.get(properties.legacy().baseUrl() + path, cookieJar);
    }

    // ---------------------------------------------------------------------
    // Persistence — dashboard
    // ---------------------------------------------------------------------

    private Student updateStudentProfile(Student student, DashboardData dashboard, String semesterLabel) {
        String name = PortalMapper.textOrNull(dashboard.studentName());
        if (name == null || "Unknown".equalsIgnoreCase(name)) {
            name = PortalMapper.textOrNull(student.getFullName());
        }
        student.setFullName(truncate(name != null ? name : student.getIdNumber(), 150));

        String program = PortalMapper.textOrNull(dashboard.program());
        if (program == null && dashboard.status() != null) {
            program = PortalMapper.textOrNull(dashboard.status().programYear());
        }
        if (program != null) {
            student.setProgram(truncate(program, 100));
        }
        return applySemester(student, semesterLabel);
    }

    private Student updateStudentSemester(Student student, String semesterLabel) {
        return applySemester(student, semesterLabel);
    }

    private Student applySemester(Student student, String semesterLabel) {
        if (semesterLabel != null && !semesterLabel.isBlank()
                && !SemesterLabelResolver.UNKNOWN.equals(semesterLabel)) {
            student.setCurriculumTerm(truncate(semesterLabel, 50));
        }
        return studentRepository.save(student);
    }

    private void persistDashboard(Student student, String semesterLabel, Instant fetchedAt, DashboardData dashboard) {
        List<AnnouncementEntity> announcements = new ArrayList<>();
        for (var announcement : nullSafe(dashboard.announcements())) {
            String title = PortalMapper.textOrNull(announcement.title());
            if (title == null) {
                continue;
            }
            announcements.add(AnnouncementEntity.builder()
                    .student(student)
                    .semesterLabel(semesterLabel)
                    .fetchedAt(fetchedAt)
                    .title(truncate(title, 255))
                    .linkUrl(truncate(PortalMapper.textOrNull(announcement.linkUrl()), 500))
                    .displayOrder(announcement.displayOrder())
                    .build());
        }
        announcementRepository.saveAll(announcements);

        List<DeanListEntryEntity> deanList = new ArrayList<>();
        for (var entry : nullSafe(dashboard.deansList())) {
            deanList.add(buildDeanListEntry(student, semesterLabel, fetchedAt, entry));
        }
        deanListEntryRepository.saveAll(deanList);

        List<StudentStatusEntity> statuses = new ArrayList<>();
        if (dashboard.status() != null) {
            String statusText = PortalMapper.textOrNull(dashboard.status().rawText());
            if (statusText != null) {
                statuses.add(StudentStatusEntity.builder()
                        .student(student)
                        .semesterLabel(semesterLabel)
                        .fetchedAt(fetchedAt)
                        .statusText(statusText)
                        .enrolled(dashboard.status().isEnrolled())
                        .programYear(truncate(PortalMapper.textOrNull(dashboard.status().programYear()), 50))
                        .build());
            }
        }
        studentStatusRepository.saveAll(statuses);
    }

    private DeanListEntryEntity buildDeanListEntry(Student student, String semesterLabel, Instant fetchedAt,
                                                   DeanListEntry entry) {
        return DeanListEntryEntity.builder()
                .student(student)
                .semesterLabel(semesterLabel)
                .fetchedAt(fetchedAt)
                .semester(PortalMapper.textOrEmpty(entry.semester()))
                .courseAndYear(PortalMapper.textOrEmpty(entry.courseAndYear()))
                // average / class_rank are NOT NULL: fall back to 0 / "" for malformed legacy cells.
                .average(PortalMapper.decimalOrZero(entry.average()))
                .classRank(PortalMapper.textOrEmpty(entry.rank()))
                .build();
    }

    // ---------------------------------------------------------------------
    // Persistence — grades
    // ---------------------------------------------------------------------

    private void persistGrades(Student student, String semesterLabel, Instant fetchedAt, GradesData grades) {
        List<GradeRecordEntity> rows = new ArrayList<>();
        for (GradeRecord grade : nullSafe(grades.grades())) {
            rows.add(GradeRecordEntity.builder()
                    .student(student)
                    .semesterLabel(semesterLabel)
                    .fetchedAt(fetchedAt)
                    .classCode(PortalMapper.textOrEmpty(grade.classCode()))
                    .courseNumber(PortalMapper.textOrEmpty(grade.courseNumber()))
                    .units(PortalMapper.decimalOrZero(grade.units()))
                    // Column widths (grade_record): grades VARCHAR(20), weights VARCHAR(50).
                    // Truncating here keeps one over-long legacy cell from failing the entire sync,
                    // the same defence the other module writers use.
                    .prelimGrade(truncate(PortalMapper.textOrNull(grade.prelimGrade()), 20))
                    .midtermGrade(truncate(PortalMapper.textOrNull(grade.midtermGrade()), 20))
                    .tentativeFinalGrade(truncate(PortalMapper.textOrNull(grade.tentativeFinalGrade()), 20))
                    .finalGrade(truncate(PortalMapper.textOrNull(grade.finalGrade()), 20))
                    .weights(truncate(PortalMapper.textOrNull(grade.weights()), 50))
                    .gradeStatus(gradeStatus(grade.gradeStatus()))
                    .evaluationUrl(truncate(PortalMapper.textOrNull(grade.evaluationUrl()), 500))
                    .completionDeadline(PortalMapper.dateOrNull(grade.completionDeadline()))
                    .build());
        }
        gradeRecordRepository.saveAll(rows);
    }

    // ---------------------------------------------------------------------
    // Persistence — attendance
    // ---------------------------------------------------------------------

    private void persistAttendance(Student student, String semesterLabel, Instant fetchedAt, AttendanceData attendance) {
        List<AttendanceRecordEntity> rows = new ArrayList<>();
        for (AttendanceClass attendanceClass : nullSafe(attendance.classes())) {
            for (var record : nullSafe(attendanceClass.records())) {
                // absence_date is NOT NULL and carries the whole meaning of the row.
                LocalDate absenceDate = record.absenceDate();
                if (absenceDate == null) {
                    log.debug("Skipping attendance row without absence date for class {}",
                            attendanceClass.classCode());
                    continue;
                }
                rows.add(AttendanceRecordEntity.builder()
                        .student(student)
                        .semesterLabel(semesterLabel)
                        .fetchedAt(fetchedAt)
                        .classCode(PortalMapper.textOrEmpty(attendanceClass.classCode()))
                        .courseTitle(PortalMapper.textOrEmpty(attendanceClass.courseTitle()))
                        .absenceDate(absenceDate)
                        .dateDropped(record.dateDropped())
                        .dateClaimed(record.dateClaimed())
                        .remarks(PortalMapper.textOrNull(record.remarks()))
                        .attendanceType(attendanceType(record.type()))
                        .build());
            }
        }
        attendanceRecordRepository.saveAll(rows);
    }

    // ---------------------------------------------------------------------
    // Persistence — transcript (parents first, then children referencing them)
    // ---------------------------------------------------------------------

    private void persistTranscript(Student student, String semesterLabel, Instant fetchedAt, TranscriptData data) {
        List<TranscriptTerm> terms = nullSafe(data.terms());

        List<TranscriptTermEntity> termEntities = new ArrayList<>();
        for (TranscriptTerm term : terms) {
            termEntities.add(TranscriptTermEntity.builder()
                    .student(student)
                    .semesterLabel(semesterLabel)
                    .fetchedAt(fetchedAt)
                    .termLabel(labelOrFallback(term.termLabel(), semesterLabel))
                    .termOrder(term.termOrder())
                    .build());
        }
        List<TranscriptTermEntity> savedTerms = transcriptTermRepository.saveAll(termEntities);

        List<TranscriptCourseEntity> courseEntities = new ArrayList<>();
        for (int i = 0; i < terms.size() && i < savedTerms.size(); i++) {
            TranscriptTermEntity parent = savedTerms.get(i);
            for (TranscriptCourse course : nullSafe(terms.get(i).courses())) {
                courseEntities.add(TranscriptCourseEntity.builder()
                        .student(student)
                        .semesterLabel(semesterLabel)
                        .fetchedAt(fetchedAt)
                        .term(parent)
                        .courseNumber(PortalMapper.textOrEmpty(course.courseNumber()))
                        .descriptiveTitle(PortalMapper.textOrEmpty(course.descriptiveTitle()))
                        .grade(PortalMapper.textOrNull(course.grade()))
                        .units(PortalMapper.decimalOrZero(course.units()))
                        .gradeStatus(gradeStatus(course.gradeStatus()))
                        .build());
            }
        }
        transcriptCourseRepository.saveAll(courseEntities);
    }

    // ---------------------------------------------------------------------
    // Persistence — curriculum (panels → terms → courses)
    // ---------------------------------------------------------------------

    private void persistCurriculum(Student student, String semesterLabel, Instant fetchedAt, CurriculumData data) {
        List<CurriculumPanel> panels = nullSafe(data.panels());

        List<CurriculumPanelEntity> panelEntities = new ArrayList<>();
        for (CurriculumPanel panel : panels) {
            panelEntities.add(CurriculumPanelEntity.builder()
                    .student(student)
                    .semesterLabel(semesterLabel)
                    .fetchedAt(fetchedAt)
                    .programName(PortalMapper.textOrEmpty(panel.programName()))
                    .curriculumTerm(PortalMapper.textOrEmpty(panel.curriculumTerm()))
                    .panelOrder(panel.panelOrder())
                    .build());
        }
        List<CurriculumPanelEntity> savedPanels = curriculumPanelRepository.saveAll(panelEntities);

        // Remember which (panel, position-in-panel) each flat term came from so the courses can be
        // re-attached to the persisted parent afterwards.
        List<CurriculumTermEntity> termEntities = new ArrayList<>();
        List<CurriculumTerm> termSources = new ArrayList<>();
        for (int p = 0; p < panels.size() && p < savedPanels.size(); p++) {
            for (CurriculumTerm term : nullSafe(panels.get(p).terms())) {
                termEntities.add(CurriculumTermEntity.builder()
                        .student(student)
                        .semesterLabel(semesterLabel)
                        .fetchedAt(fetchedAt)
                        .panel(savedPanels.get(p))
                        .termLabel(labelOrFallback(term.termLabel(), semesterLabel))
                        .termOrder(term.termOrder())
                        .build());
                termSources.add(term);
            }
        }
        List<CurriculumTermEntity> savedTerms = curriculumTermRepository.saveAll(termEntities);

        List<CurriculumCourseEntity> courseEntities = new ArrayList<>();
        for (int i = 0; i < savedTerms.size() && i < termSources.size(); i++) {
            for (CurriculumCourse course : nullSafe(termSources.get(i).courses())) {
                courseEntities.add(CurriculumCourseEntity.builder()
                        .student(student)
                        .semesterLabel(semesterLabel)
                        .fetchedAt(fetchedAt)
                        .term(savedTerms.get(i))
                        .courseNumber(PortalMapper.textOrEmpty(course.courseNumber()))
                        .courseDescription(PortalMapper.textOrEmpty(course.courseDescription()))
                        .units(PortalMapper.decimalOrZero(course.units()))
                        .completed(course.isCompleted())
                        .build());
            }
        }
        curriculumCourseRepository.saveAll(courseEntities);
    }

    // ---------------------------------------------------------------------
    // Persistence — schedule and statement of accounts
    // ---------------------------------------------------------------------

    private int persistSchedule(Student student, String semesterLabel, Instant fetchedAt, ScheduleData data) {
        List<ScheduleEntryEntity> rows = new ArrayList<>();
        for (var entry : nullSafe(data.entries())) {
            rows.add(ScheduleEntryEntity.builder()
                    .student(student)
                    .semesterLabel(semesterLabel)
                    .fetchedAt(fetchedAt)
                    .courseCode(truncate(PortalMapper.textOrNull(entry.courseCode()), 50))
                    .courseTitle(truncate(PortalMapper.textOrNull(entry.courseTitle()), 150))
                    .dayOfWeek(truncate(PortalMapper.textOrNull(entry.dayOfWeek()), 20))
                    .timeStart(entry.timeStart())
                    .timeEnd(entry.timeEnd())
                    .room(truncate(PortalMapper.textOrNull(entry.room()), 50))
                    .instructor(truncate(PortalMapper.textOrNull(entry.instructor()), 150))
                    .build());
        }
        scheduleEntryRepository.saveAll(rows);
        return rows.size();
    }

    /**
     * @return the number of line items persisted — {@code 0} when the page carried no ledger header.
     *         The count is logged so an empty result is distinguishable from a module that silently
     *         never ran.
     */
    private int persistSoa(Student student, String semesterLabel, Instant fetchedAt, SoaData data) {
        SoaLedger ledger = data.ledger();
        if (ledger == null) {
            // Without a ledger header the line items have nowhere to attach.
            log.debug("SOA page produced no ledger header; skipping persistence");
            return 0;
        }
        SoaLedgerEntity savedLedger = soaLedgerRepository.save(SoaLedgerEntity.builder()
                .student(student)
                .semesterLabel(semesterLabel)
                .fetchedAt(fetchedAt)
                .totalBalance(ledger.totalBalance())
                .currency(truncate(PortalMapper.textOrNull(ledger.currency()), 3))
                .asOfDate(ledger.asOfDate())
                .build());

        List<SoaLineItemEntity> items = new ArrayList<>();
        for (SoaLineItem item : nullSafe(data.lineItems())) {
            items.add(SoaLineItemEntity.builder()
                    .student(student)
                    .semesterLabel(semesterLabel)
                    .fetchedAt(fetchedAt)
                    .ledger(savedLedger)
                    .description(truncate(PortalMapper.textOrNull(item.description()), 255))
                    .amount(item.amount())
                    .dueDate(item.dueDate())
                    .status(truncate(PortalMapper.textOrNull(item.status()), 50))
                    .build());
        }
        soaLineItemRepository.saveAll(items);
        return items.size();
    }

    // ---------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------

    private List<String> enabledModules() {
        List<String> modules = new ArrayList<>(CORE_MODULES);
        if (isEnabled("schedule")) {
            modules.add("schedule");
        }
        if (isEnabled("soa")) {
            modules.add("soa");
        }
        return List.copyOf(modules);
    }

    private boolean isEnabled(String module) {
        return switch (module) {
            case "schedule" -> properties.modules().schedule().enabled();
            case "soa" -> properties.modules().soa().enabled();
            default -> true;
        };
    }

    /** A non-null stand-in for the {@code NOT NULL} {@code sync_run.semester_label} column. */
    private static String storedSemester(Student student) {
        String term = student.getCurriculumTerm();
        return term == null || term.isBlank() ? SemesterLabelResolver.UNKNOWN : term;
    }

    private static com.bitlag.portal.entity.GradeStatus gradeStatus(
            com.bitlag.portal.integration.legacy.dto.GradeStatus status) {
        if (status == null) {
            return com.bitlag.portal.entity.GradeStatus.IN_PROGRESS;
        }
        return switch (status) {
            case GRADED -> com.bitlag.portal.entity.GradeStatus.GRADED;
            case PENDING_EVALUATION -> com.bitlag.portal.entity.GradeStatus.PENDING_EVALUATION;
            case IN_PROGRESS -> com.bitlag.portal.entity.GradeStatus.IN_PROGRESS;
        };
    }

    private static com.bitlag.portal.entity.AttendanceType attendanceType(
            com.bitlag.portal.integration.legacy.dto.AttendanceType type) {
        if (type == null) {
            return com.bitlag.portal.entity.AttendanceType.ABSENT;
        }
        return switch (type) {
            case ABSENT -> com.bitlag.portal.entity.AttendanceType.ABSENT;
            case LATE -> com.bitlag.portal.entity.AttendanceType.LATE;
        };
    }

    private static String labelOrFallback(String label, String fallback) {
        String trimmed = PortalMapper.textOrNull(label);
        return trimmed != null ? truncate(trimmed, 100) : truncate(fallback, 100);
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max);
    }

    private static <T> List<T> nullSafe(List<T> values) {
        return values == null ? List.of() : values;
    }
}
