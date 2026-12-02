package com.bitlag.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * Sync state for the current student.
 *
 * @param lastSyncRun most recent run, or {@code null} if the student never synced
 * @param isSyncing   {@code true} while a run is in flight for this student
 */
public record SyncStatusResponse(
        SyncRunDto lastSyncRun,
        @JsonProperty("isSyncing") boolean isSyncing) {
}
