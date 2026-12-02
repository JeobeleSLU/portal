package com.bitlag.portal.dto;

import com.bitlag.portal.entity.GradeStatus;

import java.math.BigDecimal;

/** One enrolled class with its grade columns. */
public record GradeRecordDto(
        Long id,
        String classCode,
        String courseNumber,
        BigDecimal units,
        String prelimGrade,
        String midtermGrade,
        String tentativeFinalGrade,
        String finalGrade,
        String weights,
        GradeStatus gradeStatus,
        String evaluationUrl) {
}
