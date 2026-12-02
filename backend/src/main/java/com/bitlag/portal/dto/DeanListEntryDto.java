package com.bitlag.portal.dto;

import java.math.BigDecimal;

/** Dean's List row on the dashboard. */
public record DeanListEntryDto(Long id, String semester, String courseAndYear, BigDecimal average, String rank) {
}
