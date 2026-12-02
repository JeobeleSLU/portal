package com.bitlag.portal.integration.legacy.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record SoaLedger(
    BigDecimal totalBalance,
    String currency,
    LocalDate asOfDate
) {}
