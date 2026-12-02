package com.bitlag.portal.controller;

import com.bitlag.portal.dto.SyncResponse;
import com.bitlag.portal.dto.SyncStatusResponse;
import com.bitlag.portal.exception.LegacySessionExpiredException;
import com.bitlag.portal.service.CurrentStudentService;
import com.bitlag.portal.sync.SyncService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * On-demand scraping of the legacy portal.
 *
 * <p>Syncs are per-student and guarded: a second concurrent request for the same student answers
 * 400 while a run is in flight. Unknown module names answer 400, disabled modules 501.</p>
 */
@RestController
@RequestMapping("/api/sync")
@Tag(name = "Sync", description = "Scrape and persist legacy portal snapshots")
@RequiredArgsConstructor
public class SyncController {

    private final SyncService syncService;
    private final CurrentStudentService currentStudentService;

    @PostMapping
    @Operation(summary = "Sync every enabled module")
    public SyncResponse syncAll(HttpServletRequest httpRequest) {
        return syncService.syncAll(currentStudentId(), sessionId(httpRequest));
    }

    @PostMapping("/{module}")
    @Operation(summary = "Sync a single module (dashboard|grades|attendance|transcript|curriculum|schedule|soa)")
    public SyncResponse syncModule(@PathVariable String module, HttpServletRequest httpRequest) {
        return syncService.syncModule(currentStudentId(), sessionId(httpRequest), module);
    }

    @GetMapping("/status")
    @Operation(summary = "Last sync run and whether a sync is currently running")
    public SyncStatusResponse status() {
        return syncService.status(currentStudentId());
    }

    private Long currentStudentId() {
        return currentStudentService.requireCurrentStudent().getId();
    }

    /** The HTTP session id keys the per-user legacy cookie jar in {@code LegacyHttpClient}. */
    private static String sessionId(HttpServletRequest httpRequest) {
        HttpSession session = httpRequest.getSession(false);
        if (session == null) {
            throw new LegacySessionExpiredException("No portal session to sync from");
        }
        return session.getId();
    }
}
