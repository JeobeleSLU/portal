package com.bitlag.portal.repository;

import com.bitlag.portal.entity.TranscriptCourseEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for transcript course rows. */
public interface TranscriptCourseRepository extends JpaRepository<TranscriptCourseEntity, Long> {

    @Query("select max(c.fetchedAt) from TranscriptCourseEntity c "
            + "where c.student.id = :studentId and c.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select c from TranscriptCourseEntity c "
            + "where c.student.id = :studentId and c.semesterLabel = :semesterLabel and c.fetchedAt = :fetchedAt "
            + "order by c.courseNumber asc")
    List<TranscriptCourseEntity> findSnapshot(@Param("studentId") Long studentId,
                                             @Param("semesterLabel") String semesterLabel,
                                             @Param("fetchedAt") Instant fetchedAt);

    List<TranscriptCourseEntity> findByTermIdOrderByCourseNumberAsc(Long termId);
}
