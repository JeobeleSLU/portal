package com.bitlag.portal.dto;

import com.bitlag.portal.entity.GradeStatus;

import java.math.BigDecimal;

/** One transcript course row. */
public record TranscriptCourseDto(
        Long id,
        String courseNumber,
        String descriptiveTitle,
        String grade,
        BigDecimal units,
        GradeStatus gradeStatus) {
}
