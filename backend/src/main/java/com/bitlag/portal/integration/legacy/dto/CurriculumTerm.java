package com.bitlag.portal.integration.legacy.dto;

import java.util.List;

public record CurriculumTerm(
    String termLabel,
    int termOrder,
    List<CurriculumCourse> courses
) {}
