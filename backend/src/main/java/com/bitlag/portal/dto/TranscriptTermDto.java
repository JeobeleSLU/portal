package com.bitlag.portal.dto;

import java.util.List;

/** One transcript term with its courses. */
public record TranscriptTermDto(Long id, String termLabel, Integer termOrder, List<TranscriptCourseDto> courses) {
}
