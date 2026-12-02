package com.bitlag.portal.dto;

import java.util.List;

/** One curriculum program panel (program + curriculum term header) with its terms. */
public record CurriculumPanelDto(
        Long id,
        String programName,
        String curriculumTerm,
        Integer panelOrder,
        List<CurriculumTermDto> terms) {
}
