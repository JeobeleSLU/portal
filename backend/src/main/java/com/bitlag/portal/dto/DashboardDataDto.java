package com.bitlag.portal.dto;

import java.util.List;

/** Dashboard payload: announcements, Dean's List and enrollment status. */
public record DashboardDataDto(
        List<AnnouncementDto> announcements,
        List<DeanListEntryDto> deanList,
        StudentStatusDto status) {
}
