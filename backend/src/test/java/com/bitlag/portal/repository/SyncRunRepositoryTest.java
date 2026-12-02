package com.bitlag.portal.repository;

import com.bitlag.portal.entity.Student;
import com.bitlag.portal.entity.SyncRunEntity;
import com.bitlag.portal.entity.SyncStatus;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Verifies the sync-run audit queries (latest run per student, id+student
 * scoping) and that the {@link SyncStatus} enum round-trips through the
 * {@code VARCHAR(32)} column.
 */
@DataJpaTest
@ActiveProfiles("test")
class SyncRunRepositoryTest {

    private static final String SEMESTER = "FIRST SEMESTER, 2026-2027";

    @Autowired
    private StudentRepository studentRepository;

    @Autowired
    private SyncRunRepository syncRunRepository;

    @Autowired
    private EntityManager entityManager;

    private Student student;
    private Student otherStudent;
    private SyncRunEntity olderRun;
    private SyncRunEntity newerRun;

    @BeforeEach
    void setUp() {
        student = studentRepository.save(Student.builder()
                .idNumber("2023-12345")
                .fullName("JEOBELE M. CEDEÑO")
                .program("BSIT 4")
                .build());
        otherStudent = studentRepository.save(Student.builder()
                .idNumber("2023-99999")
                .fullName("OTHER STUDENT")
                .program("BSIT 3")
                .build());

        olderRun = syncRunRepository.save(SyncRunEntity.builder()
                .student(student)
                .semesterLabel(SEMESTER)
                .startedAt(Instant.parse("2026-11-24T22:00:00Z"))
                .completedAt(Instant.parse("2026-11-24T22:00:42Z"))
                .status(SyncStatus.COMPLETED)
                .modulesSynced("dashboard,grades,attendance")
                .errorMessage(null)
                .build());

        newerRun = syncRunRepository.save(SyncRunEntity.builder()
                .student(student)
                .semesterLabel(SEMESTER)
                .startedAt(Instant.parse("2026-11-26T07:10:00Z"))
                .completedAt(null)
                .status(SyncStatus.FAILED)
                .modulesSynced("dashboard")
                .errorMessage("legacy session expired while fetching transcript")
                .build());

        // Unrelated student's run must never surface for `student`.
        syncRunRepository.save(SyncRunEntity.builder()
                .student(otherStudent)
                .semesterLabel(SEMESTER)
                .startedAt(Instant.parse("2026-11-27T00:00:00Z"))
                .status(SyncStatus.RUNNING)
                .modulesSynced(null)
                .build());
    }

    @Test
    @DisplayName("findTop1ByStudentIdOrderByStartedAtDesc returns the newest run for that student")
    void returnsNewestRunForStudent() {
        Optional<SyncRunEntity> latest =
                syncRunRepository.findTop1ByStudentIdOrderByStartedAtDesc(student.getId());

        assertThat(latest).isPresent();
        assertThat(latest.get().getId()).isEqualTo(newerRun.getId());
        assertThat(latest.get().getStartedAt()).isEqualTo(Instant.parse("2026-11-26T07:10:00Z"));
    }

    @Test
    @DisplayName("findByIdAndStudentId scopes the lookup to the owning student")
    void findByIdAndStudentIdIsStudentScoped() {
        Optional<SyncRunEntity> owned = syncRunRepository.findByIdAndStudentId(olderRun.getId(), student.getId());
        assertThat(owned).isPresent();
        assertThat(owned.get().getModulesSynced()).isEqualTo("dashboard,grades,attendance");

        assertThat(syncRunRepository.findByIdAndStudentId(olderRun.getId(), otherStudent.getId()))
                .isEmpty();
    }

    @Test
    @DisplayName("SyncStatus round-trips as its enum name")
    void syncStatusRoundTrips() {
        entityManager.flush();
        entityManager.clear();

        SyncRunEntity reloaded = syncRunRepository.findById(newerRun.getId()).orElseThrow();
        assertThat(reloaded.getStatus()).isEqualTo(SyncStatus.FAILED);
        assertThat(reloaded.getCompletedAt()).isNull();
        assertThat(reloaded.getErrorMessage()).isEqualTo("legacy session expired while fetching transcript");

        SyncRunEntity reloadedOlder = syncRunRepository.findById(olderRun.getId()).orElseThrow();
        assertThat(reloadedOlder.getStatus()).isEqualTo(SyncStatus.COMPLETED);
    }
}
