package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.TranscriptData;
import com.bitlag.portal.integration.legacy.dto.TranscriptTerm;
import com.bitlag.portal.integration.legacy.dto.TranscriptCourse;
import com.bitlag.portal.integration.legacy.dto.GradeStatus;
import org.jsoup.nodes.Document;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class TranscriptParserTest extends AbstractParserTest {

    @Autowired
    private TranscriptParser transcriptParser;

    @Test
    void parseTranscript() throws Exception {
        Document doc = loadFixture("iSLU Student Portal. trasncripthtml.html");
        String semester = extractSemesterLabel(doc);

        TranscriptData data = transcriptParser.parse(doc, semester);

        assertEquals(semester, data.semesterLabel());

        List<TranscriptTerm> terms = data.terms();
        assertNotNull(terms);
        assertFalse(terms.isEmpty());

        // Check term order
        for (int i = 0; i < terms.size(); i++) {
            assertEquals(i, terms.get(i).termOrder());
        }

        // Check FIRST SEMESTER 2023-2024
        TranscriptTerm firstTerm = terms.stream()
                .filter(t -> t.termLabel().contains("FIRST SEMESTER, 2023-2024"))
                .findFirst()
                .orElseThrow();
        assertNotNull(firstTerm);
        assertFalse(firstTerm.courses().isEmpty());

        // Check specific courses
        List<TranscriptCourse> courses = firstTerm.courses();
        assertTrue(courses.stream().anyMatch(c -> "CFE 101".equals(c.courseNumber())));
        assertTrue(courses.stream().anyMatch(c -> "IT 111".equals(c.courseNumber())));
        assertTrue(courses.stream().anyMatch(c -> "IT 111L".equals(c.courseNumber())));

        // Check grades
        TranscriptCourse cfe101 = courses.stream()
                .filter(c -> "CFE 101".equals(c.courseNumber()))
                .findFirst()
                .orElseThrow();
        assertEquals("91", cfe101.grade());
        assertEquals("3", cfe101.units());
        assertEquals(GradeStatus.GRADED, cfe101.gradeStatus());

        // Check current semester (In Progress)
        TranscriptTerm currentTerm = terms.stream()
                .filter(t -> t.termLabel().contains("FIRST SEMESTER, 2026-2027"))
                .findFirst()
                .orElseThrow();
        assertNotNull(currentTerm);
        for (TranscriptCourse course : currentTerm.courses()) {
            assertEquals(GradeStatus.IN_PROGRESS, course.gradeStatus(),
                "Current semester course " + course.courseNumber() + " should be IN_PROGRESS");
        }
    }
}