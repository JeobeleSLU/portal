package com.bitlag.portal.repository;

import com.bitlag.portal.entity.SoaLineItemEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Snapshot access for statement-of-accounts line items. */
public interface SoaLineItemRepository extends JpaRepository<SoaLineItemEntity, Long> {

    @Query("select max(i.fetchedAt) from SoaLineItemEntity i "
            + "where i.student.id = :studentId and i.semesterLabel = :semesterLabel")
    Optional<Instant> findLatestFetchedAt(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel);

    @Query("select i from SoaLineItemEntity i "
            + "where i.student.id = :studentId and i.semesterLabel = :semesterLabel and i.fetchedAt = :fetchedAt "
            + "order by i.id asc")
    List<SoaLineItemEntity> findSnapshot(@Param("studentId") Long studentId,
                                         @Param("semesterLabel") String semesterLabel,
                                         @Param("fetchedAt") Instant fetchedAt);

    List<SoaLineItemEntity> findByLedgerIdOrderByIdAsc(Long ledgerId);
}
