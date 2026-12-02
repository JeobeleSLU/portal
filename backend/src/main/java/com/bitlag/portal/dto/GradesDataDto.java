package com.bitlag.portal.dto;

import java.util.List;

/**
 * Grades payload.
 *
 * @param completionDeadline earliest non-null faculty-evaluation deadline among the records,
 *                           formatted {@code yyyy-MM-dd}; {@code null} when none is known
 */
public record GradesDataDto(List<GradeRecordDto> records, String completionDeadline) {
}
