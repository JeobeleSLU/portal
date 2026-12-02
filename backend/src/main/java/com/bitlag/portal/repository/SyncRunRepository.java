package com.bitlag.portal.repository;

import com.bitlag.portal.entity.SyncRunEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/** Audit access for sync runs (no snapshot lookups: runs are keyed by id/time). */
public interface SyncRunRepository extends JpaRepository<SyncRunEntity, Long> {

    Optional<SyncRunEntity> findTop1ByStudentIdOrderByStartedAtDesc(Long studentId);

    Optional<SyncRunEntity> findByIdAndStudentId(Long id, Long studentId);
}
