package com.bitlag.portal.integration.legacy.dto;

public record StudentStatus(
    String rawText,
    boolean isEnrolled,
    String programYear
) {}
