package com.bitlag.portal.dto;

import java.time.Duration;
import java.time.Instant;

/**
 * Envelope used by all module endpoints: {@code { "data": ..., "meta": { ... } }}.
 *
 * @param data module payload
 * @param meta snapshot metadata
 */
public record ApiResponse<T>(T data, ApiMeta meta) {

    /** A snapshot older than this is reported as {@code stale=true}. */
    public static final Duration STALE_AFTER = Duration.ofHours(4);

    /**
     * Builds a response envelope, deriving the {@code stale} flag from {@code fetchedAt}.
     */
    public static <T> ApiResponse<T> ok(T data, String semesterLabel, Instant fetchedAt) {
        return new ApiResponse<>(data, new ApiMeta(semesterLabel, fetchedAt, isStale(fetchedAt)));
    }

    /**
     * Builds a response envelope with an explicit {@code stale} flag.
     */
    public static <T> ApiResponse<T> ok(T data, String semesterLabel, Instant fetchedAt, boolean stale) {
        return new ApiResponse<>(data, new ApiMeta(semesterLabel, fetchedAt, stale));
    }

    /**
     * @return {@code true} when there is no snapshot or it is older than {@link #STALE_AFTER}
     */
    public static boolean isStale(Instant fetchedAt) {
        return fetchedAt == null || fetchedAt.isBefore(Instant.now().minus(STALE_AFTER));
    }
}
