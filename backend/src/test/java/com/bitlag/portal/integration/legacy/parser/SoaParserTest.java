package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.SoaData;
import com.bitlag.portal.integration.legacy.dto.SoaLineItem;
import org.jsoup.nodes.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Fixture-driven contract for {@link SoaParser} against the captured {@code /students/soa} page.
 */
@SpringBootTest
@ActiveProfiles("test")
class SoaParserTest extends AbstractParserTest {

    @Autowired
    private SoaParser soaParser;

    private SoaData data;

    @BeforeEach
    void parseFixture() throws Exception {
        Document document = loadFixture("slu-portal-statement-of-accounts.html");
        data = soaParser.parse(document, extractSemesterLabel(document));
    }

    @Test
    @DisplayName("the parser is enabled now that its fixture exists")
    void isEnabled() {
        assertThat(soaParser.isEnabled()).isTrue();
        assertThat(soaParser.getPath()).isEqualTo("/students/soa");
    }

    @Test
    @DisplayName("the ledger header comes from the summary prose")
    void parsesLedgerHeader() {
        assertThat(data.ledger()).isNotNull();
        assertThat(data.ledger().totalBalance()).isEqualByComparingTo("21165.00");
        assertThat(data.ledger().currency()).isEqualTo("PHP");
        assertThat(data.ledger().asOfDate()).isEqualTo(LocalDate.of(2026, 11, 26));
    }

    @Test
    @DisplayName("every breakdown row becomes a line item")
    void parsesEveryBreakdownRow() {
        assertThat(data.lineItems()).hasSize(9);
        assertThat(data.lineItems())
                .extracting(SoaLineItem::description)
                .contains("BEGINNING BALANCE", "ENDING BALANCE", "OTHER FEES");
    }

    @Test
    @DisplayName("parenthesised amounts are credits, not fees")
    void treatsParenthesesAsNegative() {
        SoaLineItem payment = data.lineItems().stream()
                .filter(item -> item.description().startsWith("Pymt BDO-08.03.26"))
                .findFirst()
                .orElseThrow();

        assertThat(payment.amount()).isEqualByComparingTo("-10.00");
        assertThat(payment.status()).isEqualTo("PAID");
    }

    @Test
    @DisplayName("fee rows keep their date, amount and the page-level NOT PAID status")
    void appliesPageStatusToFees() {
        SoaLineItem tuition = data.lineItems().stream()
                .filter(item -> item.description().startsWith("TUITION FEE @820.00"))
                .findFirst()
                .orElseThrow();

        assertThat(tuition.amount()).isEqualByComparingTo("3690.00");
        assertThat(tuition.dueDate()).isEqualTo(LocalDate.of(2026, 9, 16));
        assertThat(tuition.status()).isEqualTo("NOT PAID");
    }

    @Test
    @DisplayName("balance rows are undated and carry no status")
    void balanceRowsAreUndated() {
        SoaLineItem ending = data.lineItems().stream()
                .filter(item -> "ENDING BALANCE".equals(item.description()))
                .findFirst()
                .orElseThrow();

        assertThat(ending.amount()).isEqualByComparingTo("21165.00");
        assertThat(ending.dueDate()).isNull();
        assertThat(ending.status()).isNull();
    }
}
