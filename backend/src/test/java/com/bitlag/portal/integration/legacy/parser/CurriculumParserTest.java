package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.CurriculumData;
import com.bitlag.portal.integration.legacy.dto.CurriculumPanel;
import com.bitlag.portal.integration.legacy.dto.CurriculumTerm;
import com.bitlag.portal.integration.legacy.dto.CurriculumCourse;
import org.jsoup.nodes.Document;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class CurriculumParserTest extends AbstractParserTest {

    @Autowired
    private CurriculumParser curriculumParser;

    @Test
    void parseCurriculum() throws Exception {
        Document doc = loadFixture("iSLU Student Portal curriculum.html");
        String semester = extractSemesterLabel(doc);

        CurriculumData data = curriculumParser.parse(doc, semester);

        assertEquals(semester, data.semesterLabel());

        List<CurriculumPanel> panels = data.panels();
        assertNotNull(panels);
        assertFalse(panels.isEmpty());

        // Check program name extraction
        CurriculumPanel panel = panels.get(0);
        assertTrue(panel.programName().contains("BACHELOR OF SCIENCE"));
        assertNotNull(panel.curriculumTerm());

        // Check terms
        List<CurriculumTerm> terms = panel.terms();
        assertNotNull(terms);
        assertFalse(terms.isEmpty());

        // Check term order
        for (int i = 0; i < terms.size(); i++) {
            assertEquals(i, terms.get(i).termOrder());
        }

        // Check first term courses
        CurriculumTerm firstTerm = terms.get(0);
        assertNotNull(firstTerm);
        assertFalse(firstTerm.courses().isEmpty());

        List<CurriculumCourse> courses = firstTerm.courses();
        assertTrue(courses.stream().anyMatch(c -> "IT 111".equals(c.courseNumber())));
        assertTrue(courses.stream().anyMatch(c -> "IT 112".equals(c.courseNumber())));

        // Check completion status
        CurriculumCourse it111 = courses.stream()
                .filter(c -> "IT 111".equals(c.courseNumber()))
                .findFirst()
                .orElseThrow();
        // i.icol-accept icon indicates completed
        // The fixture should have this
    }
}