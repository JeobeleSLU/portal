package com.bitlag.portal.integration.legacy.parser;

import com.bitlag.portal.integration.legacy.dto.CurriculumData;
import com.bitlag.portal.integration.legacy.dto.CurriculumPanel;
import com.bitlag.portal.integration.legacy.dto.CurriculumTerm;
import com.bitlag.portal.integration.legacy.dto.CurriculumCourse;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Parser for the Curriculum page (/students/checklist).
 * Extracts: program panels with terms and courses.
 * Note: Header concatenates program + term - regex split required.
 * Completed courses have i.icol-accept icon.
 */
@Component
public class CurriculumParser implements ModuleParser<CurriculumData> {

    private static final Pattern HEADER_PATTERN = Pattern.compile("^(.+?)\\s+(FIRST|SECOND|SHORT TERM).+$");

    @Override
    public CurriculumData parse(Document document, String semesterLabel) {
        List<CurriculumPanel> panels = new ArrayList<>();

        // Find curriculum tables - look for tables with completed course indicators
        Elements tables = document.select("table");
        for (Element table : tables) {
            Elements headers = table.select("th");
            if (headers.size() >= 4) {
                String headerText = headers.text().toLowerCase();
                if (headerText.contains("course number") && headerText.contains("description")) {
                    parseCurriculumTable(table, panels);
                }
            }
        }

        return new CurriculumData(semesterLabel, panels);
    }

    @Override
    public String getPath() {
        return "/students/checklist";
    }

    private void parseCurriculumTable(Element table, List<CurriculumPanel> panels) {
        // The table structure: term group headers (colspan=5), then course rows
        // Panel header is in a preceding element or first row with colspan=5

        Element prevElem = table.previousElementSibling();
        String programName = "";
        String curriculumTerm = "";

        // Try to find panel header
        while (prevElem != null && programName.isEmpty()) {
            String text = prevElem.text().trim();
            Matcher m = HEADER_PATTERN.matcher(text);
            if (m.matches()) {
                programName = m.group(1).trim();
                curriculumTerm = text.substring(text.indexOf(m.group(2))).trim();
            }
            prevElem = prevElem.previousElementSibling();
        }

        if (programName.isEmpty()) {
            programName = "BACHELOR OF SCIENCE IN INFORMATION TECHNOLOGY";
        }

        CurriculumPanel panel = new CurriculumPanel(programName, curriculumTerm, 0, new ArrayList<>());
        panels.add(panel);

        int termOrder = 0;
        CurriculumTerm currentTerm = null;

        Elements rows = table.select("tr");
        for (Element row : rows) {
            Elements cells = row.select("td, th");

            // Term group header: colspan=5
            if (cells.size() == 1) {
                Element cell = cells.get(0);
                String colspan = cell.attr("colspan");
                String text = cell.text().trim();

                if ("5".equals(colspan) && !text.isEmpty() && !text.toLowerCase().contains("course number")) {
                    // New term group
                    currentTerm = new CurriculumTerm(text, termOrder++, new ArrayList<>());
                    panel.terms().add(currentTerm);
                }
                continue;
            }

            // Course row: [completion indicator], Course Number, Description, Units
            // The legacy table leads with the i.icol-accept indicator column; some rows omit it.
            if (cells.size() >= 4 && currentTerm != null) {
                boolean indicatorFirst = cells.get(0).selectFirst("i.icol-accept") != null
                        || (cells.size() == 4 && cells.get(0).text().isBlank());
                int columnOffset = indicatorFirst ? 1 : 0;
                if (cells.size() < columnOffset + 3) {
                    continue;
                }

                String courseNumber = cells.get(columnOffset).text().trim();
                String courseDescription = cells.get(columnOffset + 1).text().trim();
                String units = cells.get(columnOffset + 2).text().trim();

                // Completed courses carry the i.icol-accept icon in the leading column.
                boolean isCompleted;
                if (indicatorFirst) {
                    isCompleted = cells.get(0).selectFirst("i.icol-accept") != null;
                } else if (cells.size() > columnOffset + 3) {
                    Element indicatorCell = cells.get(columnOffset + 3);
                    if (indicatorCell.selectFirst("i.icol-accept") != null) {
                        isCompleted = true;
                    } else {
                        String cellText = indicatorCell.text().trim().toLowerCase();
                        isCompleted = cellText.contains("completed")
                                || cellText.contains("pass")
                                || cellText.contains("✓");
                    }
                } else {
                    isCompleted = false;
                }

                if (!courseNumber.isEmpty()) {
                    currentTerm.courses().add(new CurriculumCourse(
                        courseNumber, courseDescription, units, isCompleted
                    ));
                }
            }
        }
    }
}