package com.bitlag.portal.integration.legacy.dto;

import java.time.LocalTime;
import java.util.List;

public record ScheduleData(
    String semesterLabel,
    List<ScheduleEntry> entries
) {}
