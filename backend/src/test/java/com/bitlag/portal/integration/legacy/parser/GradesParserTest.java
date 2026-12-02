package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.GradesData;
import com.bitlag.portal.integration.legacy.dto.GradeRecord;
import com.bitlag.portal.integration.legacy.dto.GradeStatus;
import com.bitlag.portal.integration.legacy.dto.GradeLegend;
import org.jsoup.nodes.Document;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class GradesParserTest extends AbstractParserTest {

    @Autowired
    private GradesParser gradesParser;

    @Test
    void parseGradesWithPendingEvaluation() throws Exception {
        Document doc = loadFixture("iSLU Student Portal grades.html");
        String semester = extractSemesterLabel(doc);

        GradesData data = gradesParser.parse(doc, semester);

        assertEquals(semester, data.semesterLabel());

        List<GradeRecord> grades = data.grades();
        assertNotNull(grades);
        assertFalse(grades.isEmpty());

        // All current semester grades should be PENDING_EVALUATION
        for (GradeRecord grade : grades) {
            assertEquals(GradeStatus.PENDING_EVALUATION, grade.gradeStatus(),
                "Grade for " + grade.courseNumber() + " should be PENDING_EVALUATION");
            assertNotNull(grade.evaluationUrl(), "Should have evaluation URL for " + grade.courseNumber());
        }

        // Check specific courses
        List<String> courseNumbers = grades.stream().map(GradeRecord::courseNumber).toList();
        assertTrue(courseNumbers.contains("IT 411"));
        assertTrue(courseNumbers.contains("IT 412"));
        assertTrue(courseNumbers.contains("FOR LANG 1"));
        assertTrue(courseNumbers.contains("ITE 14"));
        assertTrue(courseNumbers.contains("ITE 30"));
        assertTrue(courseNumbers.contains("CFE 106A"));

        // Legend
        List<GradeLegend> legend = data.legend();
        assertNotNull(legend);
        // Legend should have entries like P, INC, D, NC, etc.
        assertTrue(legend.stream().anyMatch(l -> l.code().equals("P")));
        assertTrue(legend.stream().anyMatch(l -> l.code().equals("INC")));

        // Deadline note
        assertNotNull(data.deadlineNote());
    }
}