package com.bitlag.portal.integration.legacy.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record SoaLineItem(
    String description,
    BigDecimal amount,
    LocalDate dueDate,
    String status
) {}
