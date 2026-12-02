package com.bitlag.portal.repository;

import com.bitlag.portal.entity.DeanListEntryEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for the dashboard Dean's List table. */
public interface DeanListEntryRepository extends JpaRepository<DeanListEntryEntity, Long> {

    @Query("select max(d.fetchedAt) from DeanListEntryEntity d "
            + "where d.student.id = :studentId and d.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select d from DeanListEntryEntity d "
            + "where d.student.id = :studentId and d.semesterLabel = :semesterLabel and d.fetchedAt = :fetchedAt "
            + "order by d.id asc")
    List<DeanListEntryEntity> findSnapshot(@Param("studentId") Long studentId,
                                           @Param("semesterLabel") String semesterLabel,
                                           @Param("fetchedAt") Instant fetchedAt);
}
