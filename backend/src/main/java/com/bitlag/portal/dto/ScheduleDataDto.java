package com.bitlag.portal.dto;

import java.util.List;

/** Class-schedule payload. */
public record ScheduleDataDto(List<ScheduleEntryDto> entries) {
}
