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

        // The panel also carries the Dean's List table. Keeping it in the status
        // sentence is what produced the "Status: - CURRENTLY ENROLLED ... Dean's
        // List: Semester Course&Year Average Rank ..." wall of text on the
        // dashboard. The rows are parsed separately by extractDeansList, so the
        // status stops at the "Dean's List:" label.
        int deanListIndex = fullText.toLowerCase(Locale.ENGLISH).indexOf("dean's list");
        String statusText = deanListIndex > 0 ? fullText.substring(0, deanListIndex).trim() : fullText;

        boolean isEnrolled = statusText.contains("CURRENTLY ENROLLED");
        String programYear = "";

        Matcher m = Pattern.compile("(BSIT|BSCS|BSIS)\\s*\\d").matcher(statusText);
        if (m.find()) {
            programYear = m.group();
        }

        return new StudentStatus(statusText, isEnrolled, programYear);
    }

    private List<DeanListEntry> extractDeansList(Document document) {
        List<DeanListEntry> entries = new ArrayList<>();

        // Dean's List table: Semester | Course&Year | Average | Rank.
        //
        // The legacy markup does NOT use <th>: the header row is the first <tr> and its
        // cells are plain <td><strong>Semester</strong></td>. Selecting "th" therefore
        // never matched and the dashboard silently rendered "No Dean's List entries"
        // while the rows sat inside status.rawText(). Read the first row as the header
        // for both <th>- and <td>-styled tables, then skip it.
        for (Element table : document.select("table")) {
            Elements rows = table.select("tr");
            if (rows.size() < 2) {
                continue;
            }

            // Require the row to be the table's OWN four-column header. An outer
            // wrapper table (the status panel wraps this table in a <td>) also
            // contains the text "Semester … Average … Rank" via its nested rows,
            // and matching it produced one phantom entry plus the real five.
            Elements headerCells = rows.get(0).select("th, td");
            if (headerCells.size() != 4) {
                continue;
            }

            String headerText = headerCells.text().toLowerCase(Locale.ENGLISH);
            if (!(headerText.contains("semester")
                    && headerText.contains("average")
                    && headerText.contains("rank"))) {
                continue;
            }

            for (int i = 1; i < rows.size(); i++) {
                Elements cells = rows.get(i).select("td");
                if (cells.size() < 4) {
                    continue;
                }
                entries.add(new DeanListEntry(
                        cells.get(0).text().trim(),
                        cells.get(1).text().trim(),
                        cells.get(2).text().trim(),
                        cells.get(3).text().trim()));
            }
            break;
        }

        return entries;
    }

    private List<Announcement> extractAnnouncements(Document document) {
        List<Announcement> announcements = new ArrayList<>();
        int order = 0;

        // Announcements panel: each bulletin is an <h4> inside its own bordered
        // <div>, with the "view link" anchor nested in a sibling <div>. The old
        // `h4 + a` selector never matched that nesting, so every sync produced
        // zero announcements even though the legacy page lists three.
        for (Element heading : document.select("#dBGbody h4")) {
            String title = heading.text().trim();
            if (title.isEmpty()) {
                continue;
            }

            Element container = heading.parent();
            Element link = container != null ? container.selectFirst("a[href]") : null;
            if (link == null) {
                Element sibling = heading.nextElementSibling();
                link = sibling != null ? sibling.selectFirst("a[href]") : null;
            }

            String href = link != null ? link.attr("href") : "";
            if (announcements.stream().noneMatch(existing -> existing.title().equals(title))) {
                announcements.add(new Announcement(title, href, order++));
            }
        }

        // Fallback for a flat heading/anchor pairing (kept for older captures).
        Elements links = document.select("#dBGbody h4 + a");
        for (Element link : links) {
            String title = link.text().trim();
            String href = link.attr("href");
            if (!title.isEmpty() && announcements.stream().noneMatch(a -> a.title().equals(title))) {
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