package com.bitlag.portal.dto;

import java.util.List;

/**
 * Result of a sync request.
 *
 * @param syncRunId     primary key of the persisted {@code sync_run} row
 * @param status        {@code RUNNING}, {@code COMPLETED} or {@code FAILED}
 * @param modulesSynced modules that were persisted during this run
 */
public record SyncResponse(Long syncRunId, String status, List<String> modulesSynced) {
}
