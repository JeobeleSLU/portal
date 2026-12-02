package com.bitlag.portal.integration.legacy.dto;

import java.time.LocalTime;

public record ScheduleEntry(
    String courseCode,
    String courseTitle,
    String dayOfWeek,
    LocalTime timeStart,
    LocalTime timeEnd,
    String room,
    String instructor
) {}
