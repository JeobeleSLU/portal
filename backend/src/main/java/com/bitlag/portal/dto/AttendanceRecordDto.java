package com.bitlag.portal.dto;

import com.bitlag.portal.entity.AttendanceType;

import java.time.LocalDate;

/** One attendance incident (absence or late), flattened across classes. */
public record AttendanceRecordDto(
        Long id,
        String classCode,
        String courseTitle,
        LocalDate absenceDate,
        LocalDate dateDropped,
        LocalDate dateClaimed,
        String remarks,
        AttendanceType attendanceType) {
}
