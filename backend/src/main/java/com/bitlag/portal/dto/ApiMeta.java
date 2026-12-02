package com.bitlag.portal.dto;

import java.time.Instant;

/**
 * Snapshot metadata returned with every module response.
 *
 * @param semesterLabel semester the snapshot belongs to (e.g. {@code "FIRST SEMESTER, 2026-2027"})
 * @param fetchedAt     when the snapshot was scraped from the legacy portal; {@code null} when no
 *                      snapshot exists yet
 * @param stale         {@code true} when the snapshot is missing or older than four hours
 */
public record ApiMeta(String semesterLabel, Instant fetchedAt, boolean stale) {
}
