package com.bitlag.portal.integration.legacy.dto;

import java.util.List;

public record GradesData(
    String semesterLabel,
    List<GradeRecord> grades,
    List<GradeLegend> legend,
    String deadlineNote
) {}
