package com.bitlag.portal.entity;

/**
 * Lifecycle of a single sync run.
 *
 * <p>Stored as {@code VARCHAR(32)} in MySQL (no native ENUM) and mapped with
 * {@code @Enumerated(EnumType.STRING)}.</p>
 */
public enum SyncStatus {
    RUNNING,
    COMPLETED,
    FAILED
}
