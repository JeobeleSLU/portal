package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.ScheduleData;
import com.bitlag.portal.integration.legacy.dto.ScheduleEntry;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Parser for the Schedule page ({@code /students/classsched}).
 *
 * <p>The legacy page carries the same data twice: a fullcalendar widget whose events only exist as
 * inline JS, and a plain {@code table.mws-table} listing. This parser reads the table, which is the
 * stable source: {@code Class Code | Course Number | Course Description | Units | Schedule | Days | Room}.</p>
 *
 * <p>Two legacy quirks drive the implementation:</p>
 * <ul>
 *   <li><strong>One row can cover several weekdays.</strong> {@code Days} is compressed
 *       ({@code MWF}, {@code TTHS}). Each day becomes its own {@link ScheduleEntry} so the weekly
 *       view can group per day without re-implementing the decoding in the UI.</li>
 *   <li><strong>The meridiem belongs to the end time.</strong> {@code 1130 - 1230 PM} is
 *       11:30 AM&ndash;12:30 PM, not 23:30&ndash;12:30. The start time is derived from the end time and is
 *       only re-interpreted when the naive reading would run backwards.</li>
 * </ul>
 *
 * <p>A trailing totals row (blank class code, unit subtotal only) is skipped. {@code instructor} is
 * absent from this table and is left {@code null}.</p>
 */
@Component
public class ScheduleParser implements ModuleParser<ScheduleData> {

    private static final String PATH = "/students/classsched";

    /** e.g. {@code 0530 - 0630 PM}, tolerant of en dashes and extra spacing. */
    private static final Pattern TIME_RANGE =
            Pattern.compile("(\\d{3,4})\\s*[-\u2013]\\s*(\\d{3,4})\\s*([AP]M)");

    private static final int EXPECTED_COLUMNS = 7;

    /** Below this the row cannot be identified as a class; the Room column alone is optional. */
    private static final int MIN_COLUMNS = 6;

    private static final Logger log = LoggerFactory.getLogger(ScheduleParser.class);

    @Override
    public ScheduleData parse(Document document, String semesterLabel) {
        List<ScheduleEntry> entries = new ArrayList<>();
        Element table = findScheduleTable(document);
        if (table == null) {
            return new ScheduleData(semesterLabel, entries);
        }

        for (Element row : table.select("tbody tr")) {
            Elements cells = row.select("td");
            if (cells.size() < MIN_COLUMNS) {
                // Cannot identify the class at all — log it rather than vanish silently.
                log.debug("Skipping schedule row with {} cell(s): {}", cells.size(), row.text());
                continue;
            }
            // A blank class code marks the unit-subtotal / spacer row.
            if (cells.get(0).text().isBlank()) {
                continue;
            }

            String courseCode = blankToNull(cells.get(1).text());
            String courseTitle = blankToNull(cells.get(2).text());
            // A trailing cells-missing Room column must not drop the class.
            String room = cells.size() > 6 ? blankToNull(cells.get(6).text()) : null;

            LocalTime[] times = parseTimeRange(cells.get(4).text());
            LocalTime start = times == null ? null : times[0];
            LocalTime end = times == null ? null : times[1];

            List<String> days = expandDays(cells.get(5).text());
            if (days.isEmpty()) {
                // Keep the class even when the day is unreadable, so nothing is silently dropped.
                entries.add(new ScheduleEntry(courseCode, courseTitle, null, start, end, room, null));
                continue;
            }
            for (String day : days) {
                entries.add(new ScheduleEntry(courseCode, courseTitle, day, start, end, room, null));
            }
        }

        return new ScheduleData(semesterLabel, entries);
    }

    @Override
    public String getPath() {
        return PATH;
    }

    /** The listing table, identified by its header rather than by position on the page. */
    private static Element findScheduleTable(Document document) {
        if (document == null) {
            return null;
        }
        for (Element table : document.select("table.mws-table")) {
            String headers = table.select("thead").text().toLowerCase(Locale.ROOT);
            if (headers.contains("course number") && headers.contains("days")) {
                return table;
            }
        }
        return null;
    }

    /**
     * Decodes {@code HHMM - HHMM meridiem} into {@code [start, end]}, or {@code null} when the
     * value is missing or unreadable.
     */
    private static LocalTime[] parseTimeRange(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        Matcher matcher = TIME_RANGE.matcher(raw.toUpperCase(Locale.ROOT));
        if (!matcher.find()) {
            return null;
        }

        boolean endIsPm = "PM".equals(matcher.group(3));
        LocalTime end = toTime(matcher.group(2), endIsPm);
        LocalTime start = toTime(matcher.group(1), endIsPm);
        if (end == null || start == null) {
            return null;
        }
        if (!start.isBefore(end)) {
            // "1130 - 1230 PM": the start flopped, so it belongs to the other half of the day.
            LocalTime flipped = toTime(matcher.group(1), !endIsPm);
            if (flipped != null) {
                start = flipped;
            }
        }
        if (!start.isBefore(end)) {
            // Degenerate row such as "0900 - 0900 AM": report no times rather than an inverted range.
            return null;
        }
        return new LocalTime[] {start, end};
    }

    /** Parses a zero-padded {@code HHMM} pair; returns {@code null} for impossible values. */
    private static LocalTime toTime(String hhmm, boolean pm) {
        int packed;
        try {
            packed = Integer.parseInt(hhmm);
        } catch (NumberFormatException ex) {
            return null;
        }
        int hours = packed / 100;
        int minutes = packed % 100;
        if (minutes > 59) {
            return null;
        }
        if (pm && hours < 12) {
            hours += 12;
        } else if (!pm && hours == 12) {
            hours = 0;
        }
        if (hours > 23) {
            return null;
        }
        return LocalTime.of(hours, minutes);
    }

    /**
     * Whole-token day names. Exact matching matters: a character scan over {@code "TBA"} yields
     * Tuesday and over {@code "SAT"} yields Saturday+Tuesday, silently showing a class on a day it
     * is not held. Only segments made purely of day letters fall through to {@link #scanDays}.
     */
    private static final Map<String, List<String>> DAY_TOKENS = Map.ofEntries(
            Map.entry("M", List.of("Monday")),
            Map.entry("MON", List.of("Monday")),
            Map.entry("MONDAY", List.of("Monday")),
            Map.entry("T", List.of("Tuesday")),
            Map.entry("TUE", List.of("Tuesday")),
            Map.entry("TUES", List.of("Tuesday")),
            Map.entry("TUESDAY", List.of("Tuesday")),
            Map.entry("W", List.of("Wednesday")),
            Map.entry("WED", List.of("Wednesday")),
            Map.entry("WEDS", List.of("Wednesday")),
            Map.entry("WEDNESDAY", List.of("Wednesday")),
            Map.entry("TH", List.of("Thursday")),
            Map.entry("THU", List.of("Thursday")),
            Map.entry("THUR", List.of("Thursday")),
            Map.entry("THURS", List.of("Thursday")),
            Map.entry("THURSDAY", List.of("Thursday")),
            Map.entry("F", List.of("Friday")),
            Map.entry("FRI", List.of("Friday")),
            Map.entry("FRIDAY", List.of("Friday")),
            Map.entry("S", List.of("Saturday")),
            Map.entry("SAT", List.of("Saturday")),
            Map.entry("SATURDAY", List.of("Saturday")),
            Map.entry("SU", List.of("Sunday")),
            Map.entry("SUN", List.of("Sunday")),
            Map.entry("SUNDAY", List.of("Sunday")));

    /**
     * Expands a compressed day cell into full day names, in the order written.
     *
     * <p>The cell is split on non-letters and each segment is resolved as a whole token first, so
     * full names and real-world markers behave correctly: {@code SATURDAY} is Saturday only,
     * {@code TUESDAY} is Tuesday only, and {@code TBA} resolves to no day at all (the caller then
     * keeps the class with a null day, so nothing is dropped). Only segments composed purely of
     * {@code M T W H F S} — i.e. compressed forms such as {@code MWF}, {@code TTHS}, {@code MTWTH} —
     * are expanded character by character.</p>
     */
    private static List<String> expandDays(String raw) {
        List<String> days = new ArrayList<>();
        if (raw == null) {
            return days;
        }
        for (String segment : raw.toUpperCase(Locale.ROOT).split("[^A-Z]+")) {
            if (segment.isEmpty()) {
                continue;
            }
            List<String> exact = DAY_TOKENS.get(segment);
            if (exact != null) {
                days.addAll(exact);
            } else if (segment.matches("[MTWHFS]+")) {
                days.addAll(scanDays(segment));
            }
            // Any other segment (e.g. "TBA") is not a weekday and is deliberately ignored.
        }
        return days;
    }

    /** Character-by-character expansion for compressed forms such as {@code TTHS} or {@code MWF}. */
    private static List<String> scanDays(String token) {
        List<String> days = new ArrayList<>();
        int i = 0;
        while (i < token.length()) {
            char current = token.charAt(i);
            if (current == 'T' && i + 1 < token.length() && token.charAt(i + 1) == 'H') {
                days.add("Thursday");
                i += 2;
                continue;
            }
            switch (current) {
                case 'M' -> days.add("Monday");
                case 'T' -> days.add("Tuesday");
                case 'W' -> days.add("Wednesday");
                case 'F' -> days.add("Friday");
                case 'S' -> days.add("Saturday");
                default -> {
                    // Unrecognised characters are ignored rather than aborting the whole row.
                }
            }
            i++;
        }
        return days;
    }

    private static String blankToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}

