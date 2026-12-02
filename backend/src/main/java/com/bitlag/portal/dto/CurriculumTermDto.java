package com.bitlag.portal.dto;

import java.util.List;

/** One curriculum term group with its courses. */
public record CurriculumTermDto(
        Long id,
        String termLabel,
        Integer termOrder,
        List<CurriculumCourseDto> courses) {
}
