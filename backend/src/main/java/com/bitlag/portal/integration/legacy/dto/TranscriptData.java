package com.bitlag.portal.integration.legacy.dto;

import java.util.List;

public record TranscriptData(
    String semesterLabel,
    List<TranscriptTerm> terms
) {}
