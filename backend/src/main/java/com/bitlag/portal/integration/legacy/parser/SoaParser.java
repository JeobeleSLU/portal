package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.SoaData;
import com.bitlag.portal.integration.legacy.dto.SoaLedger;
import com.bitlag.portal.integration.legacy.dto.SoaLineItem;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Parser for the Statement of Accounts page ({@code /students/soa}).
 *
 * <p>The page has two parts:</p>
 * <ol>
 *   <li>a prose summary — {@code "Your remaining balance as of November 26, 2026 is: P 21,165.00"} —
 *       which becomes the {@link SoaLedger} header ({@code totalBalance} + {@code asOfDate});</li>
 *   <li>a {@code table.mws-table} "Breakdown of fees" with {@code Date | Description | Amount}.
 *       Every row of that table becomes a {@link SoaLineItem}.</li>
 * </ol>
 *
 * <p>Legacy formatting handled here:</p>
 * <ul>
 *   <li><strong>Amounts in parentheses are credits</strong> — {@code "( 8,890.00)"} is a payment of
 *       &minus;8,890.00, not a positive fee.</li>
 *   <li>Amounts carry thousands separators and padding whitespace inside a {@code <b>}.</li>
 *   <li>The {@code Date} cell is {@code MM/dd/yyyy}, and is empty for opening/closing balance rows.</li>
 *   <li>The page-level status ({@code "MID-TERM STATUS: NOT PAID."}) applies to the fee rows; payment
 *       rows are marked {@code PAID} and balance rows carry no status.</li>
 * </ul>
 *
 * <p>When neither a balance nor an "as of" date can be read, the ledger header is {@code null} and
 * only line items are returned — persisting a headerless ledger would be worse than persisting none.</p>
 */
@Component
public class SoaParser implements ModuleParser<SoaData> {

    private static final String PATH = "/students/soa";
    private static final String CURRENCY = "PHP";

    /** {@code "remaining balance as of November 26, 2026 is: P 21,165.00"} */
    private static final Pattern REMAINING_BALANCE = Pattern.compile(
            "remaining balance as of\\s+(.+?)\\s+is:\\s*(?:PHP|P)?\\s*([\\d,]+\\.\\d{2})",
            Pattern.CASE_INSENSITIVE);

    /** {@code "MID-TERM STATUS: NOT PAID."} */
    private static final Pattern STATUS = Pattern.compile(
            "STATUS:\\s*([A-Z][A-Z /-]*?)\\s*\\.", Pattern.CASE_INSENSITIVE);

    private static final DateTimeFormatter AS_OF_FORMAT =
            DateTimeFormatter.ofPattern("MMMM d, uuuu", Locale.US);
    private static final DateTimeFormatter ROW_DATE_FORMAT =
            DateTimeFormatter.ofPattern("MM/dd/uuuu", Locale.US);

    @Override
    public SoaData parse(Document document, String semesterLabel) {
        List<SoaLineItem> lineItems = new ArrayList<>();
        if (document == null || document.body() == null) {
            return new SoaData(semesterLabel, null, lineItems);
        }

        String pageText = document.body().text().replaceAll("\\s+", " ").trim();
        String status = extractStatus(pageText);

        BigDecimal totalBalance = null;
        LocalDate asOfDate = null;
        Matcher balance = REMAINING_BALANCE.matcher(pageText);
        if (balance.find()) {
            asOfDate = parseDate(balance.group(1), AS_OF_FORMAT);
            totalBalance = parseAmount(balance.group(2));
        }

        Element table = findBreakdownTable(document);
        if (table != null) {
            for (Element row : table.select("tbody tr")) {
                Elements cells = row.select("td");
                if (cells.size() < 3) {
                    continue;
                }
                String description = cells.get(1).text().trim();
                if (description.isEmpty()) {
                    continue;
                }
                lineItems.add(new SoaLineItem(
                        description,
                        parseAmount(cells.get(2).text()),
                        parseDate(cells.get(0).text(), ROW_DATE_FORMAT),
                        statusFor(description, status)));
            }
        }

        SoaLedger ledger = (totalBalance == null && asOfDate == null)
                ? null
                : new SoaLedger(totalBalance, CURRENCY, asOfDate);
        return new SoaData(semesterLabel, ledger, lineItems);
    }

    @Override
    public String getPath() {
        return PATH;
    }

    /** The "Breakdown of fees" table, identified by its header rather than by position. */
    private static Element findBreakdownTable(Document document) {
        for (Element table : document.select("table.mws-table")) {
            String headers = table.select("thead").text().toLowerCase(Locale.ROOT);
            if (headers.contains("description") && headers.contains("amount")) {
                return table;
            }
        }
        return null;
    }

    /** Reads the page-level flag, e.g. {@code "NOT PAID"} out of {@code "MID-TERM STATUS: NOT PAID."}. */
    private static String extractStatus(String pageText) {
        Matcher matcher = STATUS.matcher(pageText);
        if (!matcher.find()) {
            return null;
        }
        String value = matcher.group(1).trim().toUpperCase(Locale.ROOT);
        return value.isEmpty() ? null : value;
    }

    /**
     * Rows inherit the page status unless their description identifies them as a payment
     * ({@code PAID}) or an opening/closing balance line (no status).
     */
    private static String statusFor(String description, String pageStatus) {
        String upper = description.toUpperCase(Locale.ROOT);
        if (upper.startsWith("PYMT") || upper.startsWith("PAYMENT") || upper.startsWith("PAID")) {
            return "PAID";
        }
        if (upper.contains("BALANCE")) {
            return null;
        }
        return pageStatus;
    }

    /**
     * Parses an amount that may carry thousands separators, surrounding whitespace and
     * credit parentheses: {@code "       3,690.00"} &rarr; 3690.00, {@code "( 8,890.00)"} &rarr; -8890.00.
     */
    private static BigDecimal parseAmount(String raw) {
        if (raw == null) {
            return null;
        }
        String cleaned = raw.replace(",", "").replaceAll("\\s+", "");
        if (cleaned.isEmpty()) {
            return null;
        }
        boolean negative = cleaned.startsWith("(") && cleaned.endsWith(")");
        cleaned = cleaned.replace("(", "").replace(")", "").replace("P", "");
        if (!cleaned.matches("\\d+(\\.\\d+)?")) {
            return null;
        }
        BigDecimal value = new BigDecimal(cleaned);
        return negative ? value.negate() : value;
    }

    /** Parses a date cell with the supplied pattern, returning {@code null} for blank/unreadable values. */
    private static LocalDate parseDate(String raw, DateTimeFormatter format) {
        if (raw == null) {
            return null;
        }
        String cleaned = raw.replaceAll("\\s+", " ").trim();
        if (cleaned.isEmpty()) {
            return null;
        }
        try {
            return LocalDate.parse(cleaned, format);
        } catch (DateTimeParseException ex) {
            return null;
        }
    }
}

