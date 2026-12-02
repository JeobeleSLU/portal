package com.bitlag.portal.repository;

import com.bitlag.portal.entity.ScheduleEntryEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for the schedule module (feature flagged). */
public interface ScheduleEntryRepository extends JpaRepository<ScheduleEntryEntity, Long> {

    @Query("select max(s.fetchedAt) from ScheduleEntryEntity s "
            + "where s.student.id = :studentId and s.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select s from ScheduleEntryEntity s "
            + "where s.student.id = :studentId and s.semesterLabel = :semesterLabel and s.fetchedAt = :fetchedAt "
            + "order by s.id asc")
    List<ScheduleEntryEntity> findSnapshot(@Param("studentId") Long studentId,
                                          @Param("semesterLabel") String semesterLabel,
                                          @Param("fetchedAt") Instant fetchedAt);
}
