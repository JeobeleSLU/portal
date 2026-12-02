package com.bitlag.portal.dto;

/** Statement-of-accounts payload. {@code ledger} is {@code null} when nothing was scraped. */
public record SoaDataDto(SoaLedgerDto ledger) {
}
