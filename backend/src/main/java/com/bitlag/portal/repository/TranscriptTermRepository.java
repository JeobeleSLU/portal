package com.bitlag.portal.repository;

import com.bitlag.portal.entity.TranscriptTermEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for transcript term headers. */
public interface TranscriptTermRepository extends JpaRepository<TranscriptTermEntity, Long> {

    @Query("select max(t.fetchedAt) from TranscriptTermEntity t "
            + "where t.student.id = :studentId and t.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select t from TranscriptTermEntity t "
            + "where t.student.id = :studentId and t.semesterLabel = :semesterLabel and t.fetchedAt = :fetchedAt "
            + "order by t.termOrder asc, t.id asc")
    List<TranscriptTermEntity> findSnapshot(@Param("studentId") Long studentId,
                                           @Param("semesterLabel") String semesterLabel,
                                           @Param("fetchedAt") Instant fetchedAt);
}
