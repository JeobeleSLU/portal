package com.bitlag.portal.integration.legacy.dto;

import java.time.LocalDate;

public record AttendanceRecord(
    LocalDate absenceDate,
    LocalDate dateDropped,
    LocalDate dateClaimed,
    String remarks,
    AttendanceType type
) {}
