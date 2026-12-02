package com.bitlag.portal.integration.legacy.parser;

import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.springframework.core.io.ClassPathResource;
import org.springframework.util.StreamUtils;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Base class for parser fixture tests.
 * Loads HTML fixtures from classpath:fixtures/
 */
public abstract class AbstractParserTest {

    protected Document loadFixture(String fixtureName) throws IOException {
        ClassPathResource resource = new ClassPathResource("fixtures/" + fixtureName);
        byte[] bytes = StreamUtils.copyToByteArray(resource.getInputStream());
        String html = new String(bytes, StandardCharsets.UTF_8);
        return Jsoup.parse(html);
    }

    protected String extractSemesterLabel(Document document) {
        // Semester label appears in #mws-searchbox l strong on every page
        Element semesterEl = document.selectFirst("#mws-searchbox l strong");
        if (semesterEl != null) {
            return semesterEl.text().trim();
        }
        return "UNKNOWN SEMESTER";
    }
}