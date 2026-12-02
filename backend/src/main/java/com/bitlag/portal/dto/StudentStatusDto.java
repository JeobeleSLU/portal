package com.bitlag.portal.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

/** Enrollment status sentence shown on the dashboard. */
public record StudentStatusDto(
        Long id,
        String statusText,
        @JsonProperty("isEnrolled") boolean isEnrolled,
        String programYear) {
}
