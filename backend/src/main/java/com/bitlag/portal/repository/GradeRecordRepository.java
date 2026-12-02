package com.bitlag.portal.repository;

import com.bitlag.portal.entity.GradeRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for the grades module. */
public interface GradeRecordRepository extends JpaRepository<GradeRecordEntity, Long> {

    @Query("select max(g.fetchedAt) from GradeRecordEntity g "
            + "where g.student.id = :studentId and g.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select g from GradeRecordEntity g "
            + "where g.student.id = :studentId and g.semesterLabel = :semesterLabel and g.fetchedAt = :fetchedAt "
            + "order by g.id asc")
    List<GradeRecordEntity> findSnapshot(@Param("studentId") Long studentId,
                                        @Param("semesterLabel") String semesterLabel,
                                        @Param("fetchedAt") Instant fetchedAt);
}
