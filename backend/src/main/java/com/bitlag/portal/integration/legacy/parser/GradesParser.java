package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.GradesData;
import com.bitlag.portal.integration.legacy.dto.GradeRecord;
import com.bitlag.portal.integration.legacy.dto.GradeLegend;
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
 * Parser for the Grades page (/students/grades).
 * Extracts: grade records, legend, deadline note.
 * Handles "Evaluate faculty first" state (PENDING_EVALUATION).
 */
@Component
public class GradesParser implements ModuleParser<GradesData> {

    private static final Pattern EVAL_PATTERN = Pattern.compile("Evaluate faculty first.*");
    private static final Pattern DEADLINE_PATTERN = Pattern.compile("Deadline.*\\d{1,2}[,.]?\\s*\\w+.*\\d{4}");

    @Override
    public GradesData parse(Document document, String semesterLabel) {
        List<GradeRecord> grades = extractGrades(document);
        List<GradeLegend> legend = extractLegend(document);
        String deadlineNote = extractDeadlineNote(document);

        return new GradesData(semesterLabel, grades, legend, deadlineNote);
    }

    @Override
    public String getPath() {
        return "/students/grades";
    }

    private List<GradeRecord> extractGrades(Document document) {
        List<GradeRecord> records = new ArrayList<>();

        // Find the grades table - it's the first table with headers: Class Code, Course Number, Units, Prelim Grade, etc.
        Elements tables = document.select("table");
        for (Element table : tables) {
            Elements headers = table.select("th");
            if (headers.size() >= 7) {
                String headerText = headers.text().toLowerCase();
                if (headerText.contains("class code") && headerText.contains("prelim grade")) {
                    Elements rows = table.select("tbody tr");
                    for (Element row : rows) {
                        Elements cells = row.select("td");
                        // While the faculty evaluation is outstanding the four grade columns are
                        // collapsed into one cell with colspan="5", so a pending row has 4 <td>
                        // instead of the usual 8.
                        if (cells.size() < 4) {
                            continue;
                        }

                        String classCode = cells.get(0).text().trim();
                        String courseNumber = cells.get(1).text().trim();
                        if (classCode.isEmpty() || courseNumber.isEmpty()) {
                            continue;
                        }
                        String units = cells.get(2).text().trim();
                        String prelimGrade = cells.get(3).text().trim();
                        String midtermGrade = cells.size() > 4 ? cells.get(4).text().trim() : "";
                        String tentativeFinalGrade = cells.size() > 5 ? cells.get(5).text().trim() : "";
                        String finalGrade = cells.size() > 6 ? cells.get(6).text().trim() : "";
                        String weights = cells.size() > 7 ? cells.get(7).text().trim() : "";

                        // Determine grade status
                        GradeStatus status = GradeStatus.GRADED;
                        String evaluationUrl = null;

                        if (EVAL_PATTERN.matcher(prelimGrade).find()) {
                            status = GradeStatus.PENDING_EVALUATION;
                            // Find the evaluation link
                            Element link = cells.get(3).selectFirst("a");
                            if (link != null) {
                                evaluationUrl = resolveLink(link);
                            }
                            // "Evaluate faculty first [Click Here]" is a call to action, not a grade.
                            // Keeping it overflowed grade_record.prelim_grade (VARCHAR(20)) and aborted
                            // the whole sync with "Data too long for column 'prelim_grade'".
                            prelimGrade = null;
                            midtermGrade = null;
                            tentativeFinalGrade = null;
                            finalGrade = null;
                            weights = null;
                        } else if (prelimGrade.contains("In Progress") || finalGrade.contains("In Progress")) {
                            status = GradeStatus.IN_PROGRESS;
                        }

                        records.add(new GradeRecord(
                            classCode, courseNumber, units, prelimGrade, midtermGrade,
                            tentativeFinalGrade, finalGrade, weights, status, evaluationUrl, null
                        ));
                    }
                    break;
                }
            }
        }

        return records;
    }

    private List<GradeLegend> extractLegend(Document document) {
        List<GradeLegend> legends = new ArrayList<>();

        Elements tables = document.select("table");
        for (Element table : tables) {
            String text = table.text().toLowerCase();
            if (text.contains("passed") && text.contains("high pass") && text.contains("incomplete")) {
                Elements rows = table.select("tr");
                for (Element row : rows) {
                    Elements cells = row.select("td, th");
                    if (cells.size() >= 2) {
                        String code = cells.get(0).text().trim();
                        String description = cells.get(1).text().trim();
                        if (!code.isEmpty() && !description.isEmpty()) {
                            legends.add(new GradeLegend(code, description));
                        }
                    }
                }
                break;
            }
        }

        return legends;
    }

    /**
     * The evaluation {@code href} is relative ({@code href="evaluation"}) and the fixture document
     * has no base URI, so {@code absUrl} yields an empty string; fall back to the raw attribute.
     */
    private String resolveLink(Element link) {
        String absolute = link.absUrl("href");
        if (!absolute.isBlank()) {
            return absolute;
        }
        String href = link.attr("href").trim();
        return href.isEmpty() ? null : href;
    }

    private String extractDeadlineNote(Document document) {
        String bodyText = document.body().text();
        Matcher m = DEADLINE_PATTERN.matcher(bodyText);
        if (m.find()) {
            return m.group().trim();
        }
        return "";
    }
}