package com.bitlag.portal.integration.legacy.dto;

public record TranscriptCourse(
    String courseNumber,
    String descriptiveTitle,
    String grade,
    String units,
    GradeStatus gradeStatus
) {}
