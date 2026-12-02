package com.bitlag.portal.dto;

import java.time.Instant;
import java.util.List;

/** Audit view of a single sync run. */
public record SyncRunDto(
        Long id,
        Long studentId,
        String semesterLabel,
        Instant startedAt,
        Instant completedAt,
        String status,
        List<String> modulesSynced,
        String errorMessage) {
}
