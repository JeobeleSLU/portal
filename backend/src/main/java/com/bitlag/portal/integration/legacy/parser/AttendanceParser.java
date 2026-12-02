package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.AttendanceData;
import com.bitlag.portal.integration.legacy.dto.AttendanceClass;
import com.bitlag.portal.integration.legacy.dto.AttendanceRecord;
import com.bitlag.portal.integration.legacy.dto.AttendanceType;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Parser for the Attendance page (/students/attendance).
 * Extracts: per-class attendance records with Absent/Late types.
 * Note: HTML has duplicate id="pform" and id="test" - must select by form.mws-form index.
 */
@Component
public class AttendanceParser implements ModuleParser<AttendanceData> {

    /**
     * The legacy portal renders dates as {@code AUG-24-2026}. {@code MMM} text parsing is
     * case-sensitive by default, so the formatter must opt into case-insensitive parsing or every
     * upper-case month name fails to resolve.
     */
    private static final DateTimeFormatter DATE_FMT = new DateTimeFormatterBuilder()
            .parseCaseInsensitive()
            .appendPattern("MMM-dd-yyyy")
            .toFormatter(Locale.ENGLISH);

    @Override
    public AttendanceData parse(Document document, String semesterLabel) {
        List<AttendanceClass> classes = new ArrayList<>();

        // Each class has its own <form class="mws-form"> with a hidden input[name=cl]
        Elements forms = document.select("form.mws-form");
        for (Element form : forms) {
            String classCode = "";
            String courseTitle = "";
            List<AttendanceRecord> records = new ArrayList<>();

            // Get class code from hidden input
            Element hiddenCl = form.selectFirst("input[name=cl]");
            if (hiddenCl != null) {
                classCode = hiddenCl.val().trim();
            }

            // Get course title from the panel header, e.g. "9660 - IT 412 (IT RESOURCE MANAGEMENT)"
            courseTitle = extractCourseTitle(form, classCode);

            // Parse attendance table within this form
            Element table = form.selectFirst("table");
            if (table != null) {
                Elements rows = table.select("tbody tr");
                for (Element row : rows) {
                    Elements cells = row.select("td");
                    if (cells.isEmpty()) {
                        continue;
                    }
                    // Rows start with a checkbox cell (the "apply reason" selector); it carries no
                    // date, so the five meaningful columns are shifted by one.
                    boolean hasCheckboxCell = cells.get(0).selectFirst("input[type=checkbox]") != null;
                    int offset = hasCheckboxCell ? 1 : 0;
                    if (cells.size() - offset < 5) {
                        continue;
                    }

                    String absenceDateStr = cells.get(offset).text().trim();
                    String dateDroppedStr = cells.get(offset + 1).text().trim();
                    String dateClaimedStr = cells.get(offset + 2).text().trim();
                    String remarks = cells.get(offset + 3).text().trim();
                    String typeStr = cells.get(offset + 4).text().trim();

                    LocalDate absenceDate = parseDate(absenceDateStr);
                    LocalDate dateDropped = parseDate(dateDroppedStr);
                    LocalDate dateClaimed = parseDate(dateClaimedStr);
                    AttendanceType type = parseType(typeStr);

                    if (absenceDate != null) {
                        records.add(new AttendanceRecord(absenceDate, dateDropped, dateClaimed, remarks, type));
                    }
                }
            }

            if (!classCode.isEmpty() || !records.isEmpty()) {
                classes.add(new AttendanceClass(classCode, courseTitle, records));
            }
        }

        return new AttendanceData(semesterLabel, classes);
    }

    @Override
    public String getPath() {
        return "/students/attendance";
    }

    /**
     * Reads the course title from the panel header of the class form, e.g.
     * {@code "9660 - IT 412 (IT RESOURCE MANAGEMENT)"} becomes {@code "IT 412 (IT RESOURCE MANAGEMENT)"}.
     * Falls back to a {@code <caption>} and then to an empty string.
     */
    private String extractCourseTitle(Element form, String classCode) {
        Element header = form.selectFirst(".mws-panel-header span");
        String text = header != null ? header.text().trim() : "";
        if (text.isEmpty()) {
            Element caption = form.selectFirst("caption");
            return caption != null ? caption.text().trim() : "";
        }
        if (!classCode.isEmpty()) {
            for (String prefix : new String[] {classCode + " - ", classCode + "-", classCode}) {
                if (text.startsWith(prefix)) {
                    return text.substring(prefix.length()).trim();
                }
            }
        }
        return text;
    }

    private LocalDate parseDate(String dateStr) {
        if (dateStr == null || dateStr.isEmpty() || dateStr.equals("-") || dateStr.equals("N/A")) {
            return null;
        }
        try {
            // Format: AUG-24-2026 or SEP-04-2026
            return LocalDate.parse(dateStr.trim(), DATE_FMT);
        } catch (Exception e) {
            return null;
        }
    }

    private AttendanceType parseType(String typeStr) {
        if (typeStr == null) return AttendanceType.ABSENT;
        String t = typeStr.toUpperCase().trim();
        if (t.contains("LATE")) return AttendanceType.LATE;
        return AttendanceType.ABSENT;
    }
}