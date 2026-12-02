package com.bitlag.portal.integration.legacy.dto;

public record GradeRecord(
    String classCode,
    String courseNumber,
    String units,
    String prelimGrade,
    String midtermGrade,
    String tentativeFinalGrade,
    String finalGrade,
    String weights,
    GradeStatus gradeStatus,
    String evaluationUrl,
    String completionDeadline
) {}
