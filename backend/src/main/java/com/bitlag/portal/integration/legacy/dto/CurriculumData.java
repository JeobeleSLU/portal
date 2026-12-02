package com.bitlag.portal.integration.legacy.dto;

import java.util.List;

public record CurriculumData(
    String semesterLabel,
    List<CurriculumPanel> panels
) {}
