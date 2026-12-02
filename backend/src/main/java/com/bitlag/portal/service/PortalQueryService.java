package com.bitlag.portal.service;

import com.bitlag.portal.config.LegacyPortalProperties;
import com.bitlag.portal.dto.AnnouncementDto;
import com.bitlag.portal.dto.ApiResponse;
import com.bitlag.portal.dto.AttendanceDataDto;
import com.bitlag.portal.dto.AttendanceRecordDto;
import com.bitlag.portal.dto.CurriculumDataDto;
import com.bitlag.portal.dto.CurriculumPanelDto;
import com.bitlag.portal.dto.CurriculumTermDto;
import com.bitlag.portal.dto.DashboardDataDto;
import com.bitlag.portal.dto.DeanListEntryDto;
import com.bitlag.portal.dto.GradeRecordDto;
import com.bitlag.portal.dto.GradesDataDto;
import com.bitlag.portal.dto.ScheduleDataDto;
import com.bitlag.portal.dto.ScheduleEntryDto;
import com.bitlag.portal.dto.SoaDataDto;
import com.bitlag.portal.dto.StudentStatusDto;
import com.bitlag.portal.dto.TranscriptCourseDto;
import com.bitlag.portal.dto.TranscriptDataDto;
import com.bitlag.portal.dto.TranscriptTermDto;
import com.bitlag.portal.entity.CurriculumCourseEntity;
import com.bitlag.portal.entity.CurriculumPanelEntity;
import com.bitlag.portal.entity.CurriculumTermEntity;
import com.bitlag.portal.entity.GradeRecordEntity;
import com.bitlag.portal.entity.SoaLedgerEntity;
import com.bitlag.portal.entity.SoaLineItemEntity;
import com.bitlag.portal.entity.Student;
import com.bitlag.portal.entity.TranscriptCourseEntity;
import com.bitlag.portal.entity.TranscriptTermEntity;
import com.bitlag.portal.exception.ModuleUnavailableException;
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
import com.bitlag.portal.repository.TranscriptCourseRepository;
import com.bitlag.portal.repository.TranscriptTermRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * Read side of the API: serves the newest persisted snapshot for a
 * {@code (student, semester)} pair.
 *
 * <p>Contract: a missing snapshot is <strong>never</strong> a 404. The module answers with an empty
 * payload and {@code meta.stale=true} so the frontend can render an empty state and trigger a sync.
 * {@code stale} is recomputed on every read (older than {@link ApiResponse#STALE_AFTER}).</p>
 */
@Service
@RequiredArgsConstructor
public class PortalQueryService {

    private final StudentRepository studentRepository;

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

    private final LegacyPortalProperties properties;

    // ---------------------------------------------------------------------
    // Dashboard
    // ---------------------------------------------------------------------

    @Transactional(readOnly = true)
    public ApiResponse<DashboardDataDto> dashboard(Long studentId, String semesterOrNull) {
        String semester = resolveSemester(studentId, semesterOrNull);

        Optional<Instant> latest = latestOf(
                announcementRepository.findLatestFetchedAt(studentId, semester),
                deanListEntryRepository.findLatestFetchedAt(studentId, semester),
                studentStatusRepository.findLatestFetchedAt(studentId, semester));
        if (latest.isEmpty()) {
            return ApiResponse.ok(new DashboardDataDto(List.of(), List.of(), null), semester, null);
        }

        Instant fetchedAt = latest.get();
        List<AnnouncementDto> announcements = announcementRepository
                .findSnapshot(studentId, semester, fetchedAt).stream()
                .map(PortalMapper::toAnnouncementDto)
                .toList();
        List<DeanListEntryDto> deanList = deanListEntryRepository
                .findSnapshot(studentId, semester, fetchedAt).stream()
                .map(PortalMapper::toDeanListEntryDto)
                .toList();
        StudentStatusDto status = studentStatusRepository
                .findSnapshot(studentId, semester, fetchedAt).stream()
                .findFirst()
                .map(PortalMapper::toStudentStatusDto)
                .orElse(null);

        return ApiResponse.ok(new DashboardDataDto(announcements, deanList, status), semester, fetchedAt);
    }

    // ---------------------------------------------------------------------
    // Grades
    // ---------------------------------------------------------------------

    @Transactional(readOnly = true)
    public ApiResponse<GradesDataDto> grades(Long studentId, String semesterOrNull) {
        String semester = resolveSemester(studentId, semesterOrNull);

        Optional<Instant> latest = gradeRecordRepository.findLatestFetchedAt(studentId, semester);
        if (latest.isEmpty()) {
            return ApiResponse.ok(new GradesDataDto(List.of(), null), semester, null);
        }

        Instant fetchedAt = latest.get();
        List<GradeRecordEntity> rows = gradeRecordRepository.findSnapshot(studentId, semester, fetchedAt);
        List<GradeRecordDto> records = rows.stream().map(PortalMapper::toGradeRecordDto).toList();
        return ApiResponse.ok(new GradesDataDto(records, PortalMapper.earliestDeadline(rows)),
                semester, fetchedAt);
    }

    // ---------------------------------------------------------------------
    // Attendance
    // ---------------------------------------------------------------------

    @Transactional(readOnly = true)
    public ApiResponse<AttendanceDataDto> attendance(Long studentId, String semesterOrNull) {
        String semester = resolveSemester(studentId, semesterOrNull);

        Optional<Instant> latest = attendanceRecordRepository.findLatestFetchedAt(studentId, semester);
        if (latest.isEmpty()) {
            return ApiResponse.ok(new AttendanceDataDto(List.of()), semester, null);
        }

        Instant fetchedAt = latest.get();
        List<AttendanceRecordDto> records = attendanceRecordRepository
                .findSnapshot(studentId, semester, fetchedAt).stream()
                .map(PortalMapper::toAttendanceRecordDto)
                .toList();
        return ApiResponse.ok(new AttendanceDataDto(records), semester, fetchedAt);
    }

    // ---------------------------------------------------------------------
    // Transcript
    // ---------------------------------------------------------------------

    @Transactional(readOnly = true)
    public ApiResponse<TranscriptDataDto> transcript(Long studentId, String semesterOrNull) {
        String semester = resolveSemester(studentId, semesterOrNull);

        Optional<Instant> latest = transcriptTermRepository.findLatestFetchedAt(studentId, semester);
        if (latest.isEmpty()) {
            return ApiResponse.ok(new TranscriptDataDto(List.of()), semester, null);
        }

        Instant fetchedAt = latest.get();
        List<TranscriptTermEntity> terms = transcriptTermRepository.findSnapshot(studentId, semester, fetchedAt);
        Map<Long, List<TranscriptCourseEntity>> coursesByTermId = transcriptCourseRepository
                .findSnapshot(studentId, semester, fetchedAt).stream()
                .collect(Collectors.groupingBy(course -> course.getTerm().getId(),
                        LinkedHashMap::new, Collectors.toList()));

        List<TranscriptTermDto> termDtos = terms.stream()
                .map(term -> PortalMapper.toTranscriptTermDto(term,
                        coursesByTermId.getOrDefault(term.getId(), List.of())))
                .toList();
        return ApiResponse.ok(new TranscriptDataDto(termDtos), semester, fetchedAt);
    }

    // ---------------------------------------------------------------------
    // Curriculum
    // ---------------------------------------------------------------------

    @Transactional(readOnly = true)
    public ApiResponse<CurriculumDataDto> curriculum(Long studentId, String semesterOrNull) {
        String semester = resolveSemester(studentId, semesterOrNull);

        Optional<Instant> latest = curriculumPanelRepository.findLatestFetchedAt(studentId, semester);
        if (latest.isEmpty()) {
            return ApiResponse.ok(new CurriculumDataDto(List.of()), semester, null);
        }

        Instant fetchedAt = latest.get();
        List<CurriculumPanelEntity> panels =
                curriculumPanelRepository.findSnapshot(studentId, semester, fetchedAt);
        Map<Long, List<CurriculumTermEntity>> termsByPanelId = curriculumTermRepository
                .findSnapshot(studentId, semester, fetchedAt).stream()
                .collect(Collectors.groupingBy(term -> term.getPanel().getId(),
                        LinkedHashMap::new, Collectors.toList()));
        Map<Long, List<CurriculumCourseEntity>> coursesByTermId = curriculumCourseRepository
                .findSnapshot(studentId, semester, fetchedAt).stream()
                .collect(Collectors.groupingBy(course -> course.getTerm().getId(),
                        LinkedHashMap::new, Collectors.toList()));

        List<CurriculumPanelDto> panelDtos = panels.stream()
                .map(panel -> {
                    List<CurriculumTermDto> termDtos = termsByPanelId
                            .getOrDefault(panel.getId(), List.of()).stream()
                            .map(term -> PortalMapper.toCurriculumTermDto(term,
                                    coursesByTermId.getOrDefault(term.getId(), List.of())))
                            .toList();
                    return PortalMapper.toCurriculumPanelDto(panel, termDtos);
                })
                .toList();
        return ApiResponse.ok(new CurriculumDataDto(panelDtos), semester, fetchedAt);
    }

    // ---------------------------------------------------------------------
    // Schedule (feature flagged)
    // ---------------------------------------------------------------------

    @Transactional(readOnly = true)
    public ApiResponse<ScheduleDataDto> schedule(Long studentId, String semesterOrNull) {
        requireEnabled(properties.modules().schedule().enabled(), "schedule");
        String semester = resolveSemester(studentId, semesterOrNull);

        Optional<Instant> latest = scheduleEntryRepository.findLatestFetchedAt(studentId, semester);
        if (latest.isEmpty()) {
            return ApiResponse.ok(new ScheduleDataDto(List.of()), semester, null);
        }

        Instant fetchedAt = latest.get();
        List<ScheduleEntryDto> entries = scheduleEntryRepository
                .findSnapshot(studentId, semester, fetchedAt).stream()
                .map(PortalMapper::toScheduleEntryDto)
                .toList();
        return ApiResponse.ok(new ScheduleDataDto(entries), semester, fetchedAt);
    }

    // ---------------------------------------------------------------------
    // Statement of accounts (feature flagged)
    // ---------------------------------------------------------------------

    @Transactional(readOnly = true)
    public ApiResponse<SoaDataDto> soa(Long studentId, String semesterOrNull) {
        requireEnabled(properties.modules().soa().enabled(), "soa");
        String semester = resolveSemester(studentId, semesterOrNull);

        Optional<Instant> latest = soaLedgerRepository.findLatestFetchedAt(studentId, semester);
        if (latest.isEmpty()) {
            return ApiResponse.ok(new SoaDataDto(null), semester, null);
        }

        Instant fetchedAt = latest.get();
        Optional<SoaLedgerEntity> ledger = soaLedgerRepository
                .findSnapshot(studentId, semester, fetchedAt).stream()
                .findFirst();
        if (ledger.isEmpty()) {
            return ApiResponse.ok(new SoaDataDto(null), semester, fetchedAt);
        }

        SoaLedgerEntity header = ledger.get();
        List<SoaLineItemEntity> items =
                soaLineItemRepository.findByLedgerIdOrderByIdAsc(header.getId());
        return ApiResponse.ok(new SoaDataDto(PortalMapper.toSoaLedgerDto(header, items)),
                semester, fetchedAt);
    }

    // ---------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------

    private static void requireEnabled(boolean enabled, String module) {
        if (!enabled) {
            throw new ModuleUnavailableException(module);
        }
    }

    /**
     * Explicit {@code ?semester=} wins; otherwise the student's current curriculum term is used.
     */
    private String resolveSemester(Long studentId, String semesterOrNull) {
        if (semesterOrNull != null && !semesterOrNull.isBlank()) {
            return semesterOrNull.trim();
        }
        return studentRepository.findById(studentId)
                .map(Student::getCurriculumTerm)
                .filter(term -> term != null && !term.isBlank())
                .orElse(SemesterLabelResolver.UNKNOWN);
    }

    /**
     * @return the newest of the supplied {@code max(fetched_at)} results, or empty when the student
     *         has never synced that combination of tables
     */
    @SafeVarargs
    private static Optional<Instant> latestOf(Optional<Instant>... candidates) {
        Instant latest = null;
        for (Optional<Instant> candidate : candidates) {
            if (candidate != null && candidate.isPresent()) {
                Instant value = candidate.get();
                if (latest == null || value.isAfter(latest)) {
                    latest = value;
                }
            }
        }
        return Optional.ofNullable(latest);
    }
}
