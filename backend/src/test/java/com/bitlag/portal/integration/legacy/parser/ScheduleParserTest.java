package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.ScheduleData;
import com.bitlag.portal.integration.legacy.dto.ScheduleEntry;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Fixture-driven contract for {@link ScheduleParser} against the captured
 * {@code /students/classsched} page. Assertions describe real rows, so the parser cannot regress
 * back into returning an empty list unnoticed.
 */
@SpringBootTest
@ActiveProfiles("test")
class ScheduleParserTest extends AbstractParserTest {

    @Autowired
    private ScheduleParser scheduleParser;

    private ScheduleData data;

    @BeforeEach
    void parseFixture() throws Exception {
        Document document = loadFixture("slu-portal-schedule.html");
        data = scheduleParser.parse(document, extractSemesterLabel(document));
    }

    @Test
    @DisplayName("the parser is enabled now that its fixture exists")
    void isEnabled() {
        assertThat(scheduleParser.isEnabled()).isTrue();
        assertThat(scheduleParser.getPath()).isEqualTo("/students/classsched");
    }

    @Test
    @DisplayName("every class row is parsed, with multi-day codes expanded per day")
    void expandsMultiDayCodes() {
        // 3 x TTHS (3 days) + 2 x MWF (3 days) + 1 x TH (1 day) = 16 entries
        assertThat(data.entries()).hasSize(16);
        assertThat(data.entries())
                .allSatisfy(entry -> assertThat(entry.courseCode()).isNotBlank());
    }

    @Test
    @DisplayName("TTHS expands to Tuesday, Thursday and Saturday in written order")
    void expandsTths() {
        assertThat(data.entries().stream()
                .filter(entry -> "IT 411".equals(entry.courseCode()))
                .map(ScheduleEntry::dayOfWeek))
                .containsExactly("Tuesday", "Thursday", "Saturday");
    }

    @Test
    @DisplayName("a single-day code produces exactly one entry on that day")
    void expandsSingleDayCode() {
        List<ScheduleEntry> cfe = data.entries().stream()
                .filter(entry -> "CFE 106A".equals(entry.courseCode()))
                .toList();

        assertThat(cfe).hasSize(1);
        assertThat(cfe.get(0).dayOfWeek()).isEqualTo("Thursday");
        assertThat(cfe.get(0).timeStart()).isEqualTo(LocalTime.of(9, 0));
        assertThat(cfe.get(0).timeEnd()).isEqualTo(LocalTime.of(10, 30));
    }

    @Test
    @DisplayName("an evening slot keeps its wall-clock times and room")
    void parsesEveningSlot() {
        ScheduleEntry it411 = find("IT 411", "Tuesday");

        assertThat(it411.courseTitle()).isEqualTo("IT PROJECT 2");
        assertThat(it411.timeStart()).isEqualTo(LocalTime.of(17, 30));
        assertThat(it411.timeEnd()).isEqualTo(LocalTime.of(18, 30));
        assertThat(it411.room()).isEqualTo("ONLINE");
        assertThat(it411.instructor()).isNull();
    }

    @Test
    @DisplayName("11:30 - 12:30 PM is late morning to noon, not 23:30")
    void handlesMeridiemThatBelongsToTheEndTime() {
        ScheduleEntry forLang = find("FOR LANG 1", "Tuesday");

        assertThat(forLang.timeStart()).isEqualTo(LocalTime.of(11, 30));
        assertThat(forLang.timeEnd()).isEqualTo(LocalTime.of(12, 30));
    }

    @Test
    @DisplayName("12:30 - 1:30 PM starts just after noon")
    void parsesPostMeridiemNoonSlot() {
        ScheduleEntry it412 = find("IT 412", "Monday");

        assertThat(it412.timeStart()).isEqualTo(LocalTime.of(12, 30));
        assertThat(it412.timeEnd()).isEqualTo(LocalTime.of(13, 30));
    }

    @Test
    @DisplayName("the unit-total row is not mistaken for a class")
    void skipsTotalsRow() {
        assertThat(data.entries())
                .extracting(ScheduleEntry::courseCode)
                .doesNotContainNull();
        assertThat(data.entries()).noneSatisfy(entry -> assertThat(entry.courseCode()).isBlank());
    }

    private ScheduleEntry find(String courseCode, String dayOfWeek) {
        return data.entries().stream()
                .filter(entry -> courseCode.equals(entry.courseCode()))
                .filter(entry -> dayOfWeek.equals(entry.dayOfWeek()))
                .findFirst()
                .orElseThrow(() -> new AssertionError(
                        "No entry for " + courseCode + " on " + dayOfWeek));
    }

    // ------------------------------------------------------------------
    // Day / time decoding edge cases the captured fixture cannot cover.
    // These are built as synthetic tables so a regression cannot hide behind the one fixture.
    // ------------------------------------------------------------------

    @Test
    @DisplayName("day cells resolve as whole tokens: TBA invents nothing, full names count once")
    void resolvesDayTokensAsWholeWords() {
        String html = scheduleTable(
                row("1", "CS 101", "DATA STRUCTURES", "3", "0900 - 1000 AM", "TBA", "R1"),
                row("2", "CS 102", "ALGORITHMS", "3", "1000 - 1100 AM", "SAT", "R2"),
                row("3", "CS 103", "NETWORKS", "3", "1100 - 1200 AM", "SATURDAY", "R3"),
                row("4", "CS 104", "OPERATING SYSTEMS", "3", "1200 - 0100 PM", "TUESDAY", "R4"));

        ScheduleData parsed = scheduleParser.parse(Jsoup.parse(html), "TEST SEMESTER");
        Map<String, List<String>> daysByCourse = parsed.entries().stream()
                .collect(Collectors.groupingBy(ScheduleEntry::courseCode,
                        Collectors.mapping(ScheduleEntry::dayOfWeek, Collectors.toList())));

        // "TBA" is not a weekday: the class is kept with no day, never placed on a Tuesday.
        assertThat(daysByCourse.get("CS 101")).containsExactly((String) null);
        // "SAT" and "SATURDAY" are Saturday only — the old character scan also added Tuesday.
        assertThat(daysByCourse.get("CS 102")).containsExactly("Saturday");
        assertThat(daysByCourse.get("CS 103")).containsExactly("Saturday");
        assertThat(daysByCourse.get("CS 104")).containsExactly("Tuesday");
    }

    @Test
    @DisplayName("a degenerate range yields no times rather than an inverted interval")
    void rejectsDegenerateRange() {
        String html = scheduleTable(
                row("1", "CS 105", "ETHICS", "3", "0900 - 0900 AM", "M", "R5"));

        ScheduleData parsed = scheduleParser.parse(Jsoup.parse(html), "TEST SEMESTER");

        assertThat(parsed.entries()).hasSize(1);
        assertThat(parsed.entries().get(0).dayOfWeek()).isEqualTo("Monday");
        assertThat(parsed.entries().get(0).timeStart()).isNull();
        assertThat(parsed.entries().get(0).timeEnd()).isNull();
    }

    private static String scheduleTable(String... rows) {
        return "<table class=\"mws-table\"><thead><tr>"
                + "<th>Class Code</th><th>Course Number</th><th>Course Description</th>"
                + "<th>Units</th><th>Schedule</th><th>Days</th><th>Room</th>"
                + "</tr></thead><tbody>" + String.join("", rows) + "</tbody></table>";
    }

    private static String row(String classCode, String courseNumber, String description,
                              String units, String schedule, String days, String room) {
        return "<tr><td>" + classCode + "</td><td>" + courseNumber + "</td><td>" + description
                + "</td><td>" + units + "</td><td>" + schedule + "</td><td>" + days
                + "</td><td>" + room + "</td></tr>";
    }
}
