package com.bitlag.portal.repository;

import com.bitlag.portal.entity.StudentStatusEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for the dashboard enrollment status sentence. */
public interface StudentStatusRepository extends JpaRepository<StudentStatusEntity, Long> {

    @Query("select max(s.fetchedAt) from StudentStatusEntity s "
            + "where s.student.id = :studentId and s.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select s from StudentStatusEntity s "
            + "where s.student.id = :studentId and s.semesterLabel = :semesterLabel and s.fetchedAt = :fetchedAt "
            + "order by s.id asc")
    List<StudentStatusEntity> findSnapshot(@Param("studentId") Long studentId,
                                           @Param("semesterLabel") String semesterLabel,
                                           @Param("fetchedAt") Instant fetchedAt);
}
