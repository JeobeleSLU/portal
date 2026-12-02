package com.bitlag.portal.dto;

import java.time.LocalTime;

/** One class-schedule row. */
public record ScheduleEntryDto(
        Long id,
        String courseCode,
        String courseTitle,
        String dayOfWeek,
        LocalTime timeStart,
        LocalTime timeEnd,
        String room,
        String instructor) {
}
