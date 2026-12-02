package com.bitlag.portal.integration.legacy.dto;

import java.util.List;

public record CurriculumPanel(
    String programName,
    String curriculumTerm,
    int panelOrder,
    List<CurriculumTerm> terms
) {}
