package com.bitlag.portal.repository;

import com.bitlag.portal.entity.CurriculumCourseEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for curriculum course checklist rows. */
public interface CurriculumCourseRepository extends JpaRepository<CurriculumCourseEntity, Long> {

    @Query("select max(c.fetchedAt) from CurriculumCourseEntity c "
            + "where c.student.id = :studentId and c.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select c from CurriculumCourseEntity c "
            + "where c.student.id = :studentId and c.semesterLabel = :semesterLabel and c.fetchedAt = :fetchedAt "
            + "order by c.courseNumber asc")
    List<CurriculumCourseEntity> findSnapshot(@Param("studentId") Long studentId,
                                             @Param("semesterLabel") String semesterLabel,
                                             @Param("fetchedAt") Instant fetchedAt);

    List<CurriculumCourseEntity> findByTermIdOrderByCourseNumberAsc(Long termId);
}
