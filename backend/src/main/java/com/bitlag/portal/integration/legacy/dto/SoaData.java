package com.bitlag.portal.integration.legacy.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record SoaData(
    String semesterLabel,
    SoaLedger ledger,
    List<SoaLineItem> lineItems
) {}
