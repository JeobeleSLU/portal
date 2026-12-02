package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.AttendanceData;
import com.bitlag.portal.integration.legacy.dto.AttendanceClass;
import com.bitlag.portal.integration.legacy.dto.AttendanceRecord;
import com.bitlag.portal.integration.legacy.dto.AttendanceType;
import org.jsoup.nodes.Document;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class AttendanceParserTest extends AbstractParserTest {

    @Autowired
    private AttendanceParser attendanceParser;

    @Test
    void parseAttendance() throws Exception {
        Document doc = loadFixture("iSLU Student Portal attendance.html");
        String semester = extractSemesterLabel(doc);

        AttendanceData data = attendanceParser.parse(doc, semester);

        assertEquals(semester, data.semesterLabel());

        List<AttendanceClass> classes = data.classes();
        assertNotNull(classes);
        assertFalse(classes.isEmpty());

        // Check specific classes from fixture
        List<String> classCodes = classes.stream().map(AttendanceClass::classCode).toList();
        assertTrue(classCodes.contains("9660")); // IT 412
        assertTrue(classCodes.contains("9661")); // FOR LANG 1
        assertTrue(classCodes.contains("9662")); // ITE 14
        assertTrue(classCodes.contains("9663")); // ITE 30

        // Check IT 412 records
        AttendanceClass it412 = classes.stream()
                .filter(c -> "9660".equals(c.classCode()))
                .findFirst()
                .orElseThrow();
        assertNotNull(it412.courseTitle());
        assertTrue(it412.records().size() >= 3); // At least 3 absences

        // Check first record
        AttendanceRecord first = it412.records().get(0);
        assertEquals(LocalDate.of(2026, 8, 24), first.absenceDate());
        assertEquals(AttendanceType.ABSENT, first.type());

        // Check FOR LANG 1 has both ABSENT and LATE
        AttendanceClass forLang = classes.stream()
                .filter(c -> "9661".equals(c.classCode()))
                .findFirst()
                .orElseThrow();
        assertTrue(forLang.records().stream().anyMatch(r -> r.type() == AttendanceType.LATE));
        assertTrue(forLang.records().stream().anyMatch(r -> r.type() == AttendanceType.ABSENT));

        // Check remarks parsing
        assertTrue(forLang.records().stream()
                .anyMatch(r -> r.remarks() != null && r.remarks().contains("head ache")));
    }
}