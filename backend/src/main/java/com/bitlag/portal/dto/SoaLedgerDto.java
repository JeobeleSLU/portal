package com.bitlag.portal.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/** Statement-of-accounts ledger header with its line items. */
public record SoaLedgerDto(
        Long id,
        BigDecimal totalBalance,
        String currency,
        LocalDate asOfDate,
        List<SoaLineItemDto> lineItems) {
}
