package com.bitlag.portal.repository;

import com.bitlag.portal.entity.AnnouncementEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for the dashboard announcements table. */
public interface AnnouncementRepository extends JpaRepository<AnnouncementEntity, Long> {

    @Query("select max(a.fetchedAt) from AnnouncementEntity a "
            + "where a.student.id = :studentId and a.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select a from AnnouncementEntity a "
            + "where a.student.id = :studentId and a.semesterLabel = :semesterLabel and a.fetchedAt = :fetchedAt "
            + "order by a.displayOrder asc, a.id asc")
    List<AnnouncementEntity> findSnapshot(@Param("studentId") Long studentId,
                                          @Param("semesterLabel") String semesterLabel,
                                          @Param("fetchedAt") Instant fetchedAt);
}
