package com.bitlag.portal.integration.legacy.parser;

import org.jsoup.nodes.Document;

/**
 * Strategy interface for parsing legacy portal module HTML.
 * Each module (dashboard, grades, attendance, etc.) implements this interface.
 */
public interface ModuleParser<T> {

    /**
     * Parse the legacy HTML document into a domain object.
     *
     * @param document the parsed Jsoup Document
     * @param semesterLabel the current semester label (e.g., "FIRST SEMESTER, 2026-2027")
     * @return parsed module data
     */
    T parse(Document document, String semesterLabel);

    /**
     * The legacy URL path this parser handles (e.g., "/students/home").
     */
    String getPath();

    /**
     * Whether this parser is enabled (feature flag).
     */
    default boolean isEnabled() {
        return true;
    }
}