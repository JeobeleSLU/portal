package com.bitlag.portal.service;

import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.springframework.stereotype.Component;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Extracts the semester label from a legacy portal page.
 *
 * <p>Every legacy page renders the active semester in {@code #mws-searchbox l strong}
 * (e.g. {@code "FIRST SEMESTER, 2026-2027"}). The page body is used as a fallback in case the
 * mark-up changes, and a stable placeholder is returned when nothing can be found so that the
 * {@code NOT NULL} snapshot columns stay valid.</p>
 */
@Component
public class SemesterLabelResolver {

    /** Returned when the page cannot be understood at all. */
    public static final String UNKNOWN = "UNKNOWN SEMESTER";

    private static final Pattern FALLBACK = Pattern.compile(
            "(FIRST|SECOND|SHORT TERM)\\s*(SEMESTER)?\\s*,?\\s*\\d{4}-\\d{4}",
            Pattern.CASE_INSENSITIVE);

    /**
     * @param document a legacy portal page (may be {@code null})
     * @return a trimmed, non-blank semester label
     */
    public String resolve(Document document) {
        if (document == null) {
            return UNKNOWN;
        }

        Element labelElement = document.selectFirst("#mws-searchbox l strong");
        if (labelElement != null) {
            String text = labelElement.text().trim();
            if (!text.isEmpty()) {
                return text;
            }
        }

        if (document.body() != null) {
            Matcher matcher = FALLBACK.matcher(document.body().text());
            if (matcher.find()) {
                return matcher.group().trim();
            }
        }

        return UNKNOWN;
    }
}
