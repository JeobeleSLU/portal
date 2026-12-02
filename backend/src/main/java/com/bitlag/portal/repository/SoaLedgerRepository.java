package com.bitlag.portal.repository;

import com.bitlag.portal.entity.SoaLedgerEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for the statement-of-accounts ledger (feature flagged). */
public interface SoaLedgerRepository extends JpaRepository<SoaLedgerEntity, Long> {

    @Query("select max(l.fetchedAt) from SoaLedgerEntity l "
            + "where l.student.id = :studentId and l.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select l from SoaLedgerEntity l "
            + "where l.student.id = :studentId and l.semesterLabel = :semesterLabel and l.fetchedAt = :fetchedAt "
            + "order by l.id asc")
    List<SoaLedgerEntity> findSnapshot(@Param("studentId") Long studentId,
                                       @Param("semesterLabel") String semesterLabel,
                                       @Param("fetchedAt") Instant fetchedAt);
}
