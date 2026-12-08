package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.TranscriptData;
import com.bitlag.portal.integration.legacy.dto.TranscriptTerm;
import com.bitlag.portal.integration.legacy.dto.TranscriptCourse;
import com.bitlag.portal.integration.legacy.dto.GradeStatus;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Parser for the Transcript page (/students/transcript).
 * Extracts: terms with courses, grades, units.
 * Handles "(In Progress)" colspan=2 cells for current term.
 */
@Component
public class TranscriptParser implements ModuleParser<TranscriptData> {

    private static final Pattern TERM_PATTERN = Pattern.compile("(FIRST|SECOND|SHORT TERM).+\\d{4}-\\d{4}");

    @Override
    public TranscriptData parse(Document document, String semesterLabel) {
        List<TranscriptTerm> terms = new ArrayList<>();

        // Find the transcript table - look for table with Course Number, Descriptive Title, Grade, Units headers
        Elements tables = document.select("table");
        for (Element table : tables) {
            Elements headers = table.select("th");
            if (headers.size() >= 4) {
                String headerText = headers.text().toLowerCase();
                if (headerText.contains("course number") && headerText.contains("descriptive title")) {
                    parseTranscriptTable(table, terms);
                    break;
                }
            }
        }

        return new TranscriptData(semesterLabel, terms);
    }

    @Override
    public String getPath() {
        return "/students/transcript";
    }

    private void parseTranscriptTable(Element table, List<TranscriptTerm> terms) {
        TranscriptTerm currentTerm = null;
        int termOrder = 0;

        Elements rows = table.select("tr");
        for (Element row : rows) {
            Elements cells = row.select("td, th");

            // Check if this is a term header row (colspan=4)
            if (cells.size() == 1) {
                Element cell = cells.get(0);
                String colspan = cell.attr("colspan");
                String text = cell.text().trim();

                if ("4".equals(colspan) && TERM_PATTERN.matcher(text).matches()) {
                    // New term header
                    currentTerm = new TranscriptTerm(text, termOrder++, new ArrayList<>());
                    terms.add(currentTerm);
                }
                continue;
            }

            // Course row: Course Number, Descriptive Title, Grade, Units
            if (cells.size() >= 4 && currentTerm != null) {
                String courseNumber = cells.get(0).text().trim();
                String descriptiveTitle = cells.get(1).text().trim();
                String grade = cells.get(2).text().trim();
                String units = cells.get(3).text().trim();

                // Skip empty rows
                if (courseNumber.isEmpty() && descriptiveTitle.isEmpty()) continue;

                // Determine grade status
                GradeStatus status = GradeStatus.GRADED;
                if (grade.equalsIgnoreCase("(In Progress)") || grade.contains("In Progress")) {
                    status = GradeStatus.IN_PROGRESS;
                } else if (grade.equalsIgnoreCase("PENDING")) {
                    // "PENDING" means the grade has not been released yet (faculty evaluation outstanding).
                    // "P" means Passed and stays GRADED (default).
                    status = GradeStatus.PENDING_EVALUATION;
                }

                currentTerm.courses().add(new TranscriptCourse(
                    courseNumber, descriptiveTitle, grade, units, status
                ));
            }
        }
    }
}