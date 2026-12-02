package com.bitlag.portal.entity;

/**
 * Persisted grade lifecycle state for a class/course row.
 *
 * <p>Stored as {@code VARCHAR(32)} in MySQL (no native ENUM) and mapped with
 * {@code @Enumerated(EnumType.STRING)}, so the enum name is the DB value.</p>
 */
public enum GradeStatus {
    GRADED,
    PENDING_EVALUATION,
    IN_PROGRESS
}
