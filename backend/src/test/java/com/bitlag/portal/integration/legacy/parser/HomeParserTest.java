package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.Announcement;
import com.bitlag.portal.integration.legacy.dto.DashboardData;
import com.bitlag.portal.integration.legacy.dto.DeanListEntry;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class HomeParserTest extends AbstractParserTest {

    @Autowired
    private HomeParser homeParser;

    @Test
    void parseDashboard() throws Exception {
        Document doc = loadFixture("iSLU Student Portal.html");
        String semester = extractSemesterLabel(doc);

        DashboardData data = homeParser.parse(doc, semester);

        // Student info
        assertNotNull(data.studentName());
        assertTrue(data.studentName().contains("JUAN"));

        // Status
        assertNotNull(data.status());
        assertTrue(data.status().isEnrolled());
        assertTrue(data.status().rawText().contains("CURRENTLY ENROLLED"));

        // Dean's List — the fixture carries five rows inside the student-status panel.
        // The legacy header row uses <td><strong> instead of <th>, so this asserts the
        // table is actually parsed rather than skipped.
        List<DeanListEntry> deansList = data.deansList();
        assertNotNull(deansList);
        assertEquals(5, deansList.size());
        DeanListEntry firstEntry = deansList.get(0);
        assertEquals("FIRST SEMESTER, 2023-2024", firstEntry.semester());
        assertEquals("BSIT 1", firstEntry.courseAndYear());
        assertEquals("88.6956", firstEntry.average());
        assertEquals("309.5", firstEntry.rank());

        // The status sentence must not swallow the Dean's List table text.
        assertFalse(data.status().rawText().contains("Dean's List"));

        // Announcements — the fixture's panel lists three bulletins.
        List<Announcement> announcements = data.announcements();
        assertNotNull(announcements);
        assertEquals(3, announcements.size());
        assertTrue(announcements.get(0).title().contains("ELECTRONIC RESOURCES"));
    }
}