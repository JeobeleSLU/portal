package com.bitlag.portal.entity;

/**
 * Kind of attendance incident recorded by the legacy portal.
 *
 * <p>Stored as {@code VARCHAR(32)} in MySQL (no native ENUM) and mapped with
 * {@code @Enumerated(EnumType.STRING)}.</p>
 */
public enum AttendanceType {
    ABSENT,
    LATE
}
