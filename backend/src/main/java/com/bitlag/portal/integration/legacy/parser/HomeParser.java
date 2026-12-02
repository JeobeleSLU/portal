package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.DashboardData;
import com.bitlag.portal.integration.legacy.dto.Announcement;
import com.bitlag.portal.integration.legacy.dto.DeanListEntry;
import com.bitlag.portal.integration.legacy.dto.StudentStatus;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Parser for the Dashboard/Home page (/students/home).
 * Extracts: student name, status, Dean's List, announcements.
 */
@Component
public class HomeParser implements ModuleParser<DashboardData> {

    private static final Pattern SEMESTER_PATTERN = Pattern.compile("(FIRST|SECOND|SHORT TERM).+\\d{4}-\\d{4}");

    @Override
    public DashboardData parse(Document document, String semesterLabel) {
        String studentName = extractStudentName(document);
        String studentId = extractStudentId(document);
        String program = extractProgram(document);
        StudentStatus status = extractStatus(document);
        List<DeanListEntry> deansList = extractDeansList(document);
        List<Announcement> announcements = extractAnnouncements(document);

        return new DashboardData(studentName, studentId, program, semesterLabel, status, deansList, announcements);
    }

    @Override
    public String getPath() {
        return "/students/home";
    }

    /**
     * Locates the body of the "Student Status" panel.
     *
     * <p>The enrollment sentence is rendered inside that panel, which carries no id — only the
     * announcements panel is marked {@code #dBGbody}. The panel is therefore identified by its
     * header text, with {@code #dBGbody} kept as a last-resort fallback.</p>
     */
    private Element statusPanelBody(Document document) {
        for (Element panel : document.select("div.mws-panel")) {
            Element header = panel.selectFirst(".mws-panel-header");
            if (header != null
                    && header.text().toLowerCase(Locale.ENGLISH).contains("student status")) {
                Element body = panel.selectFirst(".mws-panel-body");
                if (body != null) {
                    return body;
                }
            }
        }
        return document.selectFirst("#dBGbody");
    }

    private String extractStudentName(Document document) {
        Element usernameEl = document.selectFirst("#mws-username");
        if (usernameEl != null) {
            return usernameEl.text().trim();
        }
        return "Unknown";
    }

    private String extractStudentId(Document document) {
        Element idEl = document.selectFirst("#mws-username");
        if (idEl != null) {
            String text = idEl.text();
            Matcher m = Pattern.compile("\\d{7}").matcher(text);
            if (m.find()) return m.group();
        }
        return "";
    }

    private String extractProgram(Document document) {
        // Program info is in the status text
        Element statusEl = statusPanelBody(document);
        if (statusEl != null) {
            String text = statusEl.text();
            Matcher m = Pattern.compile("(BSIT|BSCS|BSIS|BSIT)\\s*\\d").matcher(text);
            if (m.find()) return m.group();
        }
        return "";
    }

    private StudentStatus extractStatus(Document document) {
        Element statusContainer = statusPanelBody(document);
        if (statusContainer == null) {
            return new StudentStatus("", false, "");
        }

        String fullText = statusContainer.text().trim();
        boolean isEnrolled = fullText.contains("CURRENTLY ENROLLED");
        String programYear = "";

        Matcher m = Pattern.compile("(BSIT|BSCS|BSIS|BSIT)\\s*\\d").matcher(fullText);
        if (m.find()) {
            programYear = m.group();
        }

        return new StudentStatus(fullText, isEnrolled, programYear);
    }

    private List<DeanListEntry> extractDeansList(Document document) {
        List<DeanListEntry> entries = new ArrayList<>();

        // Dean's List table: look for table with headers Semester, Course&Year, Average, Rank
        Elements tables = document.select("table");
        for (Element table : tables) {
            Elements headers = table.select("th");
            if (headers.size() >= 4) {
                String headerText = headers.text().toLowerCase();
                if (headerText.contains("semester") && headerText.contains("average") && headerText.contains("rank")) {
                    Elements rows = table.select("tbody tr");
                    for (Element row : rows) {
                        Elements cells = row.select("td");
                        if (cells.size() >= 4) {
                            String semester = cells.get(0).text().trim();
                            String courseAndYear = cells.get(1).text().trim();
                            String average = cells.get(2).text().trim();
                            String rank = cells.get(3).text().trim();
                            entries.add(new DeanListEntry(semester, courseAndYear, average, rank));
                        }
                    }
                    break;
                }
            }
        }

        return entries;
    }

    private List<Announcement> extractAnnouncements(Document document) {
        List<Announcement> announcements = new ArrayList<>();

        // Announcements are in #dBGbody h4 + a pattern
        Elements links = document.select("#dBGbody h4 + a");
        int order = 0;
        for (Element link : links) {
            String title = link.text().trim();
            String href = link.attr("href");
            if (!title.isEmpty()) {
                announcements.add(new Announcement(title, href, order++));
            }
        }

        // Also check for event/news sections
        Elements eventLinks = document.select("[class*=event] a, [class*=news] a, [class*=announcement] a");
        for (Element link : eventLinks) {
            String title = link.text().trim();
            String href = link.attr("href");
            if (!title.isEmpty() && announcements.stream().noneMatch(a -> a.title().equals(title))) {
                announcements.add(new Announcement(title, href, order++));
            }
        }

        return announcements;
    }
}