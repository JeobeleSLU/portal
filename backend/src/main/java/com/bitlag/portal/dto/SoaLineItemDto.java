package com.bitlag.portal.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** One statement-of-accounts line item. */
public record SoaLineItemDto(Long id, String description, BigDecimal amount, LocalDate dueDate, String status) {
}
