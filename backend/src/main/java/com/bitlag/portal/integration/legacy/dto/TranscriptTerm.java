package com.bitlag.portal.integration.legacy.dto;

import java.util.List;

public record TranscriptTerm(
    String termLabel,
    int termOrder,
    List<TranscriptCourse> courses
) {}
