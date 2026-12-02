package com.bitlag.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;

/** One checklist course in the curriculum. */
public record CurriculumCourseDto(
        Long id,
        String courseNumber,
        String courseDescription,
        BigDecimal units,
        @JsonProperty("isCompleted") boolean isCompleted) {
}
