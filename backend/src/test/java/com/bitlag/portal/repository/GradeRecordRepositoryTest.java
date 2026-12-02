package com.bitlag.portal.repository;

import com.bitlag.portal.entity.GradeRecordEntity;
import com.bitlag.portal.entity.GradeStatus;
import com.bitlag.portal.entity.Student;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verifies the snapshot contract used by the sync/read services: the newest
 * {@code fetched_at} per (student, semester) is discoverable, and a snapshot
 * query returns exactly the rows of that one fetch.
 */
@DataJpaTest
@ActiveProfiles("test")
class GradeRecordRepositoryTest {

    private static final String SEMESTER = "FIRST SEMESTER, 2026-2027";
    private static final String OTHER_SEMESTER = "SECOND SEMESTER, 2025-2026";
    private static final Instant OLDER = Instant.parse("2026-11-20T08:00:00Z");
    private static final Instant NEWER = Instant.parse("2026-11-25T09:30:00Z");

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private GradeRecordRepository gradeRecordRepository;

    private Student student;

    @BeforeEach
    void setUp() {
        student = studentRepository.save(Student.builder()
                .idNumber("2023-12345")
                .fullName("JEOBELE M. CEDEÑO")
                .program("BSIT 4")
                .curriculumTerm("FIRST SEMESTER, 2018-2019")
                .build());

        // Older snapshot (2 classes, prelim grades from an earlier fetch).
        persistGrade("9659", "IT 411", "3.0", "1.50", GradeStatus.GRADED, OLDER);
        persistGrade("9660", "IT 412", "3.0", "2.00", GradeStatus.GRADED, OLDER);

        // Newer snapshot for the same (student, semester).
        persistGrade("9659", "IT 411", "3.0", "1.25", GradeStatus.GRADED, NEWER);
        persistGrade("9660", "IT 412", "3.0", "2.25", GradeStatus.PENDING_EVALUATION, NEWER);
    }

    @Test
    @DisplayName("findLatestFetchedAt returns the newest fetched_at for student+semester")
    void findLatestFetchedAtReturnsNewestSnapshot() {
        Optional<Instant> latest =
                gradeRecordRepository.findLatestFetchedAt(student.getId(), SEMESTER);

        assertThat(latest).contains(NEWER);
    }

    @Test
    @DisplayName("findLatestFetchedAt is empty when the student has no rows for the semester")
    void findLatestFetchedAtEmptyForUnknownSemester() {
        assertThat(gradeRecordRepository.findLatestFetchedAt(student.getId(), OTHER_SEMESTER))
                .isEmpty();
        assertThat(gradeRecordRepository.findLatestFetchedAt(-1L, SEMESTER)).isEmpty();
    }

    @Test
    @DisplayName("findSnapshot returns only the rows of the requested fetch, ordered by id")
    void findSnapshotReturnsOnlyRequestedBatch() {
        List<GradeRecordEntity> snapshot =
                gradeRecordRepository.findSnapshot(student.getId(), SEMESTER, NEWER);

        assertThat(snapshot).hasSize(2);
        assertThat(snapshot).allSatisfy(row -> assertThat(row.getFetchedAt()).isEqualTo(NEWER));
        assertThat(snapshot).extracting(GradeRecordEntity::getClassCode)
                .containsExactly("9659", "9660");
        assertThat(snapshot).extracting(GradeRecordEntity::getPrelimGrade)
                .containsExactly("1.25", "2.25");

        List<GradeRecordEntity> olderSnapshot =
                gradeRecordRepository.findSnapshot(student.getId(), SEMESTER, OLDER);
        assertThat(olderSnapshot).hasSize(2);
        assertThat(olderSnapshot).extracting(GradeRecordEntity::getPrelimGrade)
                .containsExactly("1.50", "2.00");
    }

    @Test
    @DisplayName("grade_status enum round-trips as its name")
    void gradeStatusEnumRoundTrips() {
        List<GradeRecordEntity> snapshot =
                gradeRecordRepository.findSnapshot(student.getId(), SEMESTER, NEWER);

        assertThat(snapshot).extracting(GradeRecordEntity::getGradeStatus)
                .containsExactly(GradeStatus.GRADED, GradeStatus.PENDING_EVALUATION);
    }

    private void persistGrade(String classCode,
                              String courseNumber,
                              String units,
                              String prelimGrade,
                              GradeStatus gradeStatus,
                              Instant fetchedAt) {
        gradeRecordRepository.save(GradeRecordEntity.builder()
                .student(student)
                .semesterLabel(SEMESTER)
                .fetchedAt(fetchedAt)
                .classCode(classCode)
                .courseNumber(courseNumber)
                .units(new BigDecimal(units))
                .prelimGrade(prelimGrade)
                .midtermGrade(null)
                .tentativeFinalGrade(null)
                .finalGrade(null)
                .weights(null)
                .gradeStatus(gradeStatus)
                .evaluationUrl(null)
                .completionDeadline(null)
                .build());
    }
}
