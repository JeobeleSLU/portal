package com.bitlag.portal.integration.legacy.dto;

import java.time.LocalDate;
import java.util.List;

public record AttendanceData(
    String semesterLabel,
    List<AttendanceClass> classes
) {}
