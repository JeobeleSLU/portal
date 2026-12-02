package com.bitlag.portal.repository;

import com.bitlag.portal.entity.CurriculumPanelEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for curriculum program panels. */
public interface CurriculumPanelRepository extends JpaRepository<CurriculumPanelEntity, Long> {

    @Query("select max(p.fetchedAt) from CurriculumPanelEntity p "
            + "where p.student.id = :studentId and p.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select p from CurriculumPanelEntity p "
            + "where p.student.id = :studentId and p.semesterLabel = :semesterLabel and p.fetchedAt = :fetchedAt "
            + "order by p.panelOrder asc, p.id asc")
    List<CurriculumPanelEntity> findSnapshot(@Param("studentId") Long studentId,
                                            @Param("semesterLabel") String semesterLabel,
                                            @Param("fetchedAt") Instant fetchedAt);
}
