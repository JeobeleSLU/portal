package com.bitlag.portal.repository;

import com.bitlag.portal.entity.GradeStatus;
import com.bitlag.portal.entity.Student;
import com.bitlag.portal.entity.TranscriptCourseEntity;
import com.bitlag.portal.entity.TranscriptTermEntity;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verifies transcript navigation ({@code findByTermId...}) ordering and that a
 * snapshot fetch only returns rows belonging to that fetch.
 */
@DataJpaTest
@ActiveProfiles("test")
class TranscriptRepositoryTest {

    private static final String SEMESTER = "FIRST SEMESTER, 2026-2027";
    private static final Instant OLDER = Instant.parse("2026-11-01T06:15:00Z");
    private static final Instant NEWER = Instant.parse("2026-11-26T14:45:00Z");

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private TranscriptTermRepository transcriptTermRepository;

    @Autowired
    private TranscriptCourseRepository transcriptCourseRepository;

    private Student student;
    private TranscriptTermEntity olderTerm;
    private TranscriptTermEntity newerTerm;

    @BeforeEach
    void setUp() {
        student = studentRepository.save(Student.builder()
                .idNumber("2023-12345")
                .fullName("JEOBELE M. CEDEÑO")
                .program("BSIT 4")
                .build());

        olderTerm = persistTerm("FIRST SEMESTER, 2025-2026", 0, OLDER);
        persistCourse(olderTerm, "IT 331", "OLD TITLE 331", "1.00", OLDER, GradeStatus.GRADED);
        persistCourse(olderTerm, "IT 332", "OLD TITLE 332", "1.25", OLDER, GradeStatus.GRADED);

        newerTerm = persistTerm("FIRST SEMESTER, 2026-2027", 0, NEWER);
        // Inserted out of course-number order on purpose.
        persistCourse(newerTerm, "IT 412", "IT RESOURCE MANAGEMENT", "2.00", NEWER, GradeStatus.IN_PROGRESS);
        persistCourse(newerTerm, "IT 411", "IT PROJECT 2", "1.75", NEWER, GradeStatus.IN_PROGRESS);
        persistCourse(newerTerm, "CFE 106A", "EMBRACING THE CICM MISSION", "1.50", NEWER, GradeStatus.IN_PROGRESS);
    }

    @Test
    @DisplayName("findByTermIdOrderByCourseNumberAsc returns the term's courses sorted by course number")
    void coursesAreOrderedByCourseNumber() {
        List<TranscriptCourseEntity> courses =
                transcriptCourseRepository.findByTermIdOrderByCourseNumberAsc(newerTerm.getId());

        assertThat(courses).extracting(TranscriptCourseEntity::getCourseNumber)
                .containsExactly("CFE 106A", "IT 411", "IT 412");
        assertThat(courses).allSatisfy(course -> {
            assertThat(course.getFetchedAt()).isEqualTo(NEWER);
            assertThat(course.getGradeStatus()).isEqualTo(GradeStatus.IN_PROGRESS);
        });
    }

    @Test
    @DisplayName("term snapshots are isolated by fetched_at")
    void termSnapshotIsolatedByFetchedAt() {
        assertThat(transcriptTermRepository.findLatestFetchedAt(student.getId(), SEMESTER))
                .contains(NEWER);

        List<TranscriptTermEntity> newestTerms =
                transcriptTermRepository.findSnapshot(student.getId(), SEMESTER, NEWER);
        assertThat(newestTerms).hasSize(1);
        assertThat(newestTerms.get(0).getTermLabel()).isEqualTo("FIRST SEMESTER, 2026-2027");

        List<TranscriptTermEntity> olderTerms =
                transcriptTermRepository.findSnapshot(student.getId(), SEMESTER, OLDER);
        assertThat(olderTerms).hasSize(1);
        assertThat(olderTerms.get(0).getId()).isEqualTo(olderTerm.getId());
    }

    @Test
    @DisplayName("course snapshot does not leak rows from other fetches")
    void courseSnapshotIsolatedByFetchedAt() {
        List<TranscriptCourseEntity> olderCourses =
                transcriptCourseRepository.findSnapshot(student.getId(), SEMESTER, OLDER);

        assertThat(olderCourses).extracting(TranscriptCourseEntity::getCourseNumber)
                .containsExactly("IT 331", "IT 332");
        assertThat(transcriptCourseRepository.findSnapshot(student.getId(), SEMESTER, NEWER))
                .hasSize(3);
        assertThat(transcriptCourseRepository.findLatestFetchedAt(student.getId(), SEMESTER))
                .contains(NEWER);
    }

    private TranscriptTermEntity persistTerm(String termLabel, int termOrder, Instant fetchedAt) {
        return transcriptTermRepository.save(TranscriptTermEntity.builder()
                .student(student)
                .semesterLabel(SEMESTER)
                .fetchedAt(fetchedAt)
                .termLabel(termLabel)
                .termOrder(termOrder)
                .build());
    }

    private void persistCourse(TranscriptTermEntity term,
                               String courseNumber,
                               String descriptiveTitle,
                               String units,
                               Instant fetchedAt,
                               GradeStatus gradeStatus) {
        transcriptCourseRepository.save(TranscriptCourseEntity.builder()
                .student(student)
                .semesterLabel(SEMESTER)
                .fetchedAt(fetchedAt)
                .term(term)
                .courseNumber(courseNumber)
                .descriptiveTitle(descriptiveTitle)
                .grade(null)
                .units(new BigDecimal(units))
                .gradeStatus(gradeStatus)
                .build());
    }
}
