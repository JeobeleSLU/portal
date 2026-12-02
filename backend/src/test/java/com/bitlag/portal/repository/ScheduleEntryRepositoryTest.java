package com.bitlag.portal.repository;

import com.bitlag.portal.entity.ScheduleEntryEntity;
import com.bitlag.portal.entity.Student;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verifies the schedule snapshot contract that
 * {@code PortalQueryService.schedule(...)} depends on: the newest
 * {@code fetched_at} per (student, semester) is discoverable through
 * {@code findLatestFetchedAt}, and {@code findSnapshot} returns exactly the
 * rows of that one fetch, in id order, without leaking another student's rows.
 *
 * <p>The optional schedule columns ({@code course_code ... instructor}) are
 * nullable in {@code schedule_entry} because the legacy page can omit any of
 * them; the last test pins that the mapping really accepts them as null.</p>
 */
@DataJpaTest
@ActiveProfiles("test")
class ScheduleEntryRepositoryTest {

    private static final String SEMESTER = "FIRST SEMESTER, 2026-2027";
    private static final String OTHER_SEMESTER = "SECOND SEMESTER, 2025-2026";
    private static final Instant OLDER = Instant.parse("2026-11-20T08:00:00Z");
    private static final Instant NEWER = Instant.parse("2026-11-25T09:30:00Z");

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private ScheduleEntryRepository scheduleEntryRepository;

    private Student student;
    private Student otherStudent;

    @BeforeEach
    void setUp() {
        student = studentRepository.save(Student.builder()
                .idNumber("2023-12345")
                .fullName("TEST STUDENT")
                .program("BSIT 4")
                .curriculumTerm("FIRST SEMESTER, 2018-2019")
                .build());
        otherStudent = studentRepository.save(Student.builder()
                .idNumber("2023-99999")
                .fullName("OTHER STUDENT")
                .program("BSIT 3")
                .build());

        // Older snapshot: the class was still in the IT building.
        persistEntry(student, SEMESTER, OLDER, "IT 411", "IT PROJECT 2", "MONDAY",
                LocalTime.of(8, 0), LocalTime.of(9, 30), "IT-201", "PROF. REYES");
        persistEntry(student, SEMESTER, OLDER, "IT 412", "IT RESOURCE MANAGEMENT", "WEDNESDAY",
                LocalTime.of(10, 0), LocalTime.of(11, 30), "IT-202", "PROF. SANTOS");

        // Newer snapshot for the same (student, semester): re-roomed and moved.
        // Deliberately inserted in reverse course-code order, so the asserted
        // order below can only come from `order by s.id asc`.
        persistEntry(student, SEMESTER, NEWER, "IT 412", "IT RESOURCE MANAGEMENT", "THURSDAY",
                LocalTime.of(13, 0), LocalTime.of(14, 30), "IT-305", "PROF. SANTOS");
        persistEntry(student, SEMESTER, NEWER, "IT 411", "IT PROJECT 2", "TUESDAY",
                LocalTime.of(7, 30), LocalTime.of(9, 0), "IT-306", "PROF. REYES");

        // Another student's fetch carries the newest timestamp and the same
        // semester label; it must never surface in this student's snapshot.
        persistEntry(otherStudent, SEMESTER, NEWER, "IT 999", "OTHER STUDENT CLASS", "FRIDAY",
                LocalTime.of(15, 0), LocalTime.of(16, 0), "IT-999", "PROF. CRUZ");
    }

    @Test
    @DisplayName("findLatestFetchedAt returns the newest fetched_at for student+semester")
    void findLatestFetchedAtReturnsNewestSnapshot() {
        Optional<Instant> latest =
                scheduleEntryRepository.findLatestFetchedAt(student.getId(), SEMESTER);

        assertThat(latest).contains(NEWER);
    }

    @Test
    @DisplayName("findLatestFetchedAt is empty when the student has no rows for the semester")
    void findLatestFetchedAtEmptyForUnknownSemester() {
        assertThat(scheduleEntryRepository.findLatestFetchedAt(student.getId(), OTHER_SEMESTER))
                .isEmpty();
        assertThat(scheduleEntryRepository.findLatestFetchedAt(-1L, SEMESTER)).isEmpty();
    }

    @Test
    @DisplayName("findSnapshot returns only the newest fetch, ordered by id asc")
    void findSnapshotReturnsOnlyRequestedBatchOrderedById() {
        List<ScheduleEntryEntity> snapshot =
                scheduleEntryRepository.findSnapshot(student.getId(), SEMESTER, NEWER);

        assertThat(snapshot).hasSize(2);
        assertThat(snapshot).allSatisfy(row -> {
            assertThat(row.getFetchedAt()).isEqualTo(NEWER);
            assertThat(row.getSemesterLabel()).isEqualTo(SEMESTER);
        });
        assertThat(snapshot).extracting(ScheduleEntryEntity::getCourseCode)
                .containsExactly("IT 412", "IT 411");
        assertThat(snapshot).extracting(ScheduleEntryEntity::getRoom)
                .containsExactly("IT-305", "IT-306");
        // No row from the other student leaks in, even though it shares the
        // semester label and the fetched_at value.
        assertThat(snapshot).extracting(ScheduleEntryEntity::getCourseCode)
                .doesNotContain("IT 999");
    }

    @Test
    @DisplayName("the two fetches stay isolated: older rows keep their own values")
    void findSnapshotSeparatesOlderAndNewerBatches() {
        List<ScheduleEntryEntity> olderSnapshot =
                scheduleEntryRepository.findSnapshot(student.getId(), SEMESTER, OLDER);

        assertThat(olderSnapshot).hasSize(2);
        assertThat(olderSnapshot).extracting(ScheduleEntryEntity::getRoom)
                .containsExactly("IT-201", "IT-202");
        assertThat(olderSnapshot).extracting(ScheduleEntryEntity::getTimeStart)
                .containsExactly(LocalTime.of(8, 0), LocalTime.of(10, 0));

        List<ScheduleEntryEntity> newerSnapshot =
                scheduleEntryRepository.findSnapshot(student.getId(), SEMESTER, NEWER);
        assertThat(newerSnapshot).extracting(ScheduleEntryEntity::getTimeStart)
                .containsExactly(LocalTime.of(13, 0), LocalTime.of(7, 30));
        assertThat(newerSnapshot).extracting(ScheduleEntryEntity::getTimeEnd)
                .containsExactly(LocalTime.of(14, 30), LocalTime.of(9, 0));

        // A timestamp nobody fetched for this semester resolves to nothing.
        assertThat(scheduleEntryRepository.findSnapshot(student.getId(), OTHER_SEMESTER, NEWER))
                .isEmpty();
    }

    @Test
    @DisplayName("nullable class-detail columns and TIME columns round-trip")
    void optionalColumnsAcceptNulls() {
        persistEntry(student, OTHER_SEMESTER, NEWER, null, null, null, null, null, null, null);

        List<ScheduleEntryEntity> snapshot =
                scheduleEntryRepository.findSnapshot(student.getId(), OTHER_SEMESTER, NEWER);

        assertThat(snapshot).hasSize(1);
        ScheduleEntryEntity row = snapshot.get(0);
        assertThat(row.getCourseCode()).isNull();
        assertThat(row.getCourseTitle()).isNull();
        assertThat(row.getDayOfWeek()).isNull();
        assertThat(row.getTimeStart()).isNull();
        assertThat(row.getTimeEnd()).isNull();
        assertThat(row.getRoom()).isNull();
        assertThat(row.getInstructor()).isNull();
    }

    private void persistEntry(Student owner,
                              String semesterLabel,
                              Instant fetchedAt,
                              String courseCode,
                              String courseTitle,
                              String dayOfWeek,
                              LocalTime timeStart,
                              LocalTime timeEnd,
                              String room,
                              String instructor) {
        scheduleEntryRepository.save(ScheduleEntryEntity.builder()
                .student(owner)
                .semesterLabel(semesterLabel)
                .fetchedAt(fetchedAt)
                .courseCode(courseCode)
                .courseTitle(courseTitle)
                .dayOfWeek(dayOfWeek)
                .timeStart(timeStart)
                .timeEnd(timeEnd)
                .room(room)
                .instructor(instructor)
                .build());
    }
}

