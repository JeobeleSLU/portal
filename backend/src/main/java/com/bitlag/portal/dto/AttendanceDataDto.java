package com.bitlag.portal.dto;

import java.util.List;

/** Attendance payload. */
public record AttendanceDataDto(List<AttendanceRecordDto> records) {
}
