package com.bitlag.portal.repository;

import com.bitlag.portal.entity.AttendanceRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for the attendance module. */
public interface AttendanceRecordRepository extends JpaRepository<AttendanceRecordEntity, Long> {

    @Query("select max(a.fetchedAt) from AttendanceRecordEntity a "
            + "where a.student.id = :studentId and a.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select a from AttendanceRecordEntity a "
            + "where a.student.id = :studentId and a.semesterLabel = :semesterLabel and a.fetchedAt = :fetchedAt "
            + "order by a.classCode asc, a.absenceDate asc")
    List<AttendanceRecordEntity> findSnapshot(@Param("studentId") Long studentId,
                                             @Param("semesterLabel") String semesterLabel,
                                             @Param("fetchedAt") Instant fetchedAt);
}
