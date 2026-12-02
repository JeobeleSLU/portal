package com.bitlag.portal.mapper;

import com.bitlag.portal.dto.AnnouncementDto;
import com.bitlag.portal.dto.AttendanceRecordDto;
import com.bitlag.portal.dto.CurriculumCourseDto;
import com.bitlag.portal.dto.CurriculumPanelDto;
import com.bitlag.portal.dto.CurriculumTermDto;
import com.bitlag.portal.dto.DeanListEntryDto;
import com.bitlag.portal.dto.GradeRecordDto;
import com.bitlag.portal.dto.ScheduleEntryDto;
import com.bitlag.portal.dto.SoaLedgerDto;
import com.bitlag.portal.dto.SoaLineItemDto;
import com.bitlag.portal.dto.StudentStatusDto;
import com.bitlag.portal.dto.SyncRunDto;
import com.bitlag.portal.dto.TranscriptCourseDto;
import com.bitlag.portal.dto.TranscriptTermDto;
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
import com.bitlag.portal.entity.StudentStatusEntity;
import com.bitlag.portal.entity.SyncRunEntity;
import com.bitlag.portal.entity.TranscriptCourseEntity;
import com.bitlag.portal.entity.TranscriptTermEntity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.Arrays;
import java.util.List;
import java.util.Objects;

/**
 * Pure, static entity-to-DTO mapping for the REST API.
 *
 * <p>Also hosts the tolerant conversion helpers shared with the sync layer
 * ({@link #decimalOrNull(String)}, {@link #decimalOrZero(String)},
 * {@link #dateOrNull(String)}, {@link #textOrEmpty(String)}). Legacy mark-up yields free-form text
 * such as {@code "3.0"}, {@code ""}, {@code "N/A"} or {@code "In Progress"} in numeric columns —
 * none of these conversions may ever throw.</p>
 */
public final class PortalMapper {

    /** ISO date used for {@code GradesDataDto.completionDeadline}. */
    public static final DateTimeFormatter ISO_DATE = DateTimeFormatter.ISO_LOCAL_DATE;

    private static final List<DateTimeFormatter> DATE_FORMATS = List.of(
            ISO_DATE,
            DateTimeFormatter.ofPattern("M/d/yyyy"),
            DateTimeFormatter.ofPattern("M/d/yy"),
            DateTimeFormatter.ofPattern("MMMM d, yyyy"),
            DateTimeFormatter.ofPattern("MMM d, yyyy"),
            DateTimeFormatter.ofPattern("d MMMM yyyy"),
            DateTimeFormatter.ofPattern("d MMM yyyy"));

    private PortalMapper() {
    }

    // ---------------------------------------------------------------------
    // Tolerant legacy value conversion
    // ---------------------------------------------------------------------

    /**
     * Parses a legacy numeric cell. Returns {@code null} for blank, non-numeric or unparseable
     * text instead of throwing.
     */
    public static BigDecimal decimalOrNull(String raw) {
        if (raw == null) {
            return null;
        }
        String cleaned = raw.replaceAll("[^0-9.-]", "");
        if (cleaned.isEmpty() || cleaned.equals("-") || cleaned.equals(".") || cleaned.equals("-.")) {
            return null;
        }
        try {
            return new BigDecimal(cleaned);
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    /**
     * Same as {@link #decimalOrNull(String)} but falls back to {@link BigDecimal#ZERO} for columns
     * the schema declares {@code NOT NULL}.
     */
    public static BigDecimal decimalOrZero(String raw) {
        BigDecimal value = decimalOrNull(raw);
        return value != null ? value : BigDecimal.ZERO;
    }

    /**
     * Parses a legacy date cell using a small set of known formats. Returns {@code null} when the
     * text is blank or does not match any format.
     */
    public static LocalDate dateOrNull(String raw) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        for (DateTimeFormatter format : DATE_FORMATS) {
            try {
                return LocalDate.parse(trimmed, format);
            } catch (DateTimeParseException ignored) {
                // try the next format
            }
        }
        return null;
    }

    /** Returns {@code ""} for {@code null}, so {@code NOT NULL} text columns never fail. */
    public static String textOrEmpty(String raw) {
        return raw == null ? "" : raw.trim();
    }

    /** Returns {@code null} for blank text, keeping optional columns empty rather than {@code ""}. */
    public static String textOrNull(String raw) {
        return raw == null || raw.isBlank() ? null : raw.trim();
    }

    /** Splits the stored comma-separated {@code modules_synced} column back into a list. */
    public static List<String> splitModules(String csv) {
        if (csv == null || csv.isBlank()) {
            return List.of();
        }
        return Arrays.stream(csv.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }

    // ---------------------------------------------------------------------
    // Dashboard
    // ---------------------------------------------------------------------

    public static AnnouncementDto toAnnouncementDto(AnnouncementEntity entity) {
        if (entity == null) {
            return null;
        }
        return new AnnouncementDto(
                entity.getId(),
                entity.getTitle(),
                entity.getLinkUrl(),
                entity.getDisplayOrder());
    }

    public static DeanListEntryDto toDeanListEntryDto(DeanListEntryEntity entity) {
        if (entity == null) {
            return null;
        }
        return new DeanListEntryDto(
                entity.getId(),
                entity.getSemester(),
                entity.getCourseAndYear(),
                entity.getAverage(),
                entity.getClassRank());
    }

    public static StudentStatusDto toStudentStatusDto(StudentStatusEntity entity) {
        if (entity == null) {
            return null;
        }
        return new StudentStatusDto(
                entity.getId(),
                entity.getStatusText(),
                entity.isEnrolled(),
                entity.getProgramYear());
    }

    // ---------------------------------------------------------------------
    // Grades
    // ---------------------------------------------------------------------

    public static GradeRecordDto toGradeRecordDto(GradeRecordEntity entity) {
        if (entity == null) {
            return null;
        }
        return new GradeRecordDto(
                entity.getId(),
                entity.getClassCode(),
                entity.getCourseNumber(),
                entity.getUnits(),
                entity.getPrelimGrade(),
                entity.getMidtermGrade(),
                entity.getTentativeFinalGrade(),
                entity.getFinalGrade(),
                entity.getWeights(),
                entity.getGradeStatus(),
                entity.getEvaluationUrl());
    }

    /**
     * Earliest non-null {@code completionDeadline} among the given records, formatted as
     * {@code yyyy-MM-dd}; {@code null} when none of the records has a deadline.
     */
    public static String earliestDeadline(List<GradeRecordEntity> records) {
        if (records == null) {
            return null;
        }
        return records.stream()
                .filter(Objects::nonNull)
                .map(GradeRecordEntity::getCompletionDeadline)
                .filter(Objects::nonNull)
                .min(LocalDate::compareTo)
                .map(ISO_DATE::format)
                .orElse(null);
    }

    // ---------------------------------------------------------------------
    // Attendance
    // ---------------------------------------------------------------------

    public static AttendanceRecordDto toAttendanceRecordDto(AttendanceRecordEntity entity) {
        if (entity == null) {
            return null;
        }
        return new AttendanceRecordDto(
                entity.getId(),
                entity.getClassCode(),
                entity.getCourseTitle(),
                entity.getAbsenceDate(),
                entity.getDateDropped(),
                entity.getDateClaimed(),
                entity.getRemarks(),
                entity.getAttendanceType());
    }

    // ---------------------------------------------------------------------
    // Transcript
    // ---------------------------------------------------------------------

    public static TranscriptCourseDto toTranscriptCourseDto(TranscriptCourseEntity entity) {
        if (entity == null) {
            return null;
        }
        return new TranscriptCourseDto(
                entity.getId(),
                entity.getCourseNumber(),
                entity.getDescriptiveTitle(),
                entity.getGrade(),
                entity.getUnits(),
                entity.getGradeStatus());
    }

    public static TranscriptTermDto toTranscriptTermDto(TranscriptTermEntity entity,
                                                        List<TranscriptCourseEntity> courses) {
        if (entity == null) {
            return null;
        }
        List<TranscriptCourseDto> mapped = courses == null
                ? List.of()
                : courses.stream().map(PortalMapper::toTranscriptCourseDto).toList();
        return new TranscriptTermDto(
                entity.getId(),
                entity.getTermLabel(),
                entity.getTermOrder(),
                mapped);
    }

    // ---------------------------------------------------------------------
    // Curriculum
    // ---------------------------------------------------------------------

    public static CurriculumCourseDto toCurriculumCourseDto(CurriculumCourseEntity entity) {
        if (entity == null) {
            return null;
        }
        return new CurriculumCourseDto(
                entity.getId(),
                entity.getCourseNumber(),
                entity.getCourseDescription(),
                entity.getUnits(),
                entity.isCompleted());
    }

    public static CurriculumTermDto toCurriculumTermDto(CurriculumTermEntity entity,
                                                        List<CurriculumCourseEntity> courses) {
        if (entity == null) {
            return null;
        }
        List<CurriculumCourseDto> mapped = courses == null
                ? List.of()
                : courses.stream().map(PortalMapper::toCurriculumCourseDto).toList();
        return new CurriculumTermDto(
                entity.getId(),
                entity.getTermLabel(),
                entity.getTermOrder(),
                mapped);
    }

    public static CurriculumPanelDto toCurriculumPanelDto(CurriculumPanelEntity entity,
                                                          List<CurriculumTermDto> terms) {
        if (entity == null) {
            return null;
        }
        return new CurriculumPanelDto(
                entity.getId(),
                entity.getProgramName(),
                entity.getCurriculumTerm(),
                entity.getPanelOrder(),
                terms == null ? List.of() : terms);
    }

    // ---------------------------------------------------------------------
    // Schedule
    // ---------------------------------------------------------------------

    public static ScheduleEntryDto toScheduleEntryDto(ScheduleEntryEntity entity) {
        if (entity == null) {
            return null;
        }
        return new ScheduleEntryDto(
                entity.getId(),
                entity.getCourseCode(),
                entity.getCourseTitle(),
                entity.getDayOfWeek(),
                entity.getTimeStart(),
                entity.getTimeEnd(),
                entity.getRoom(),
                entity.getInstructor());
    }

    // ---------------------------------------------------------------------
    // Statement of accounts
    // ---------------------------------------------------------------------

    public static SoaLineItemDto toSoaLineItemDto(SoaLineItemEntity entity) {
        if (entity == null) {
            return null;
        }
        return new SoaLineItemDto(
                entity.getId(),
                entity.getDescription(),
                entity.getAmount(),
                entity.getDueDate(),
                entity.getStatus());
    }

    public static SoaLedgerDto toSoaLedgerDto(SoaLedgerEntity entity, List<SoaLineItemEntity> lineItems) {
        if (entity == null) {
            return null;
        }
        List<SoaLineItemDto> mapped = lineItems == null
                ? List.of()
                : lineItems.stream().map(PortalMapper::toSoaLineItemDto).toList();
        return new SoaLedgerDto(
                entity.getId(),
                entity.getTotalBalance(),
                entity.getCurrency(),
                entity.getAsOfDate(),
                mapped);
    }

    // ---------------------------------------------------------------------
    // Sync
    // ---------------------------------------------------------------------

    public static SyncRunDto toSyncRunDto(SyncRunEntity entity) {
        if (entity == null) {
            return null;
        }
        return new SyncRunDto(
                entity.getId(),
                studentId(entity),
                entity.getSemesterLabel(),
                entity.getStartedAt(),
                entity.getCompletedAt(),
                entity.getStatus() == null ? null : entity.getStatus().name(),
                splitModules(entity.getModulesSynced()),
                entity.getErrorMessage());
    }

    /**
     * Reads the FK id without forcing a lazy {@code student} proxy to initialise. Falls back to
     * {@code null} when the association is not set.
     */
    private static Long studentId(SyncRunEntity entity) {
        return entity.getStudent() == null ? null : entity.getStudent().getId();
    }
}
