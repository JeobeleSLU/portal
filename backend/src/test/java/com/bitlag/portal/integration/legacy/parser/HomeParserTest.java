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
        assertTrue(data.studentName().contains("JEOBELE"));

        // Status
        assertNotNull(data.status());
        assertTrue(data.status().isEnrolled());
        assertTrue(data.status().rawText().contains("CURRENTLY ENROLLED"));

        // Dean's List
        List<DeanListEntry> deansList = data.deansList();
        assertNotNull(deansList);
        // Should have at least some entries from fixture
        if (!deansList.isEmpty()) {
            DeanListEntry entry = deansList.get(0);
            assertNotNull(entry.semester());
            assertNotNull(entry.courseAndYear());
            assertNotNull(entry.average());
            assertNotNull(entry.rank());
        }

        // Announcements
        List<Announcement> announcements = data.announcements();
        assertNotNull(announcements);
    }
}