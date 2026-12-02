package com.bitlag.portal.integration.legacy.dto;

public record CurriculumCourse(
    String courseNumber,
    String courseDescription,
    String units,
    boolean isCompleted
) {}
