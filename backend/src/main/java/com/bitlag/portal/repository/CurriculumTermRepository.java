package com.bitlag.portal.repository;

import com.bitlag.portal.entity.CurriculumTermEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for curriculum term groups. */
public interface CurriculumTermRepository extends JpaRepository<CurriculumTermEntity, Long> {

    @Query("select max(t.fetchedAt) from CurriculumTermEntity t "
            + "where t.student.id = :studentId and t.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select t from CurriculumTermEntity t "
            + "where t.student.id = :studentId and t.semesterLabel = :semesterLabel and t.fetchedAt = :fetchedAt "
            + "order by t.termOrder asc, t.id asc")
    List<CurriculumTermEntity> findSnapshot(@Param("studentId") Long studentId,
                                           @Param("semesterLabel") String semesterLabel,
                                           @Param("fetchedAt") Instant fetchedAt);

    List<CurriculumTermEntity> findByPanelIdOrderByTermOrderAsc(Long panelId);
}
