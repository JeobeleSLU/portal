package com.bitlag.portal.integration.legacy.dto;

import java.util.List;

public record DashboardData(
    String studentName,
    String studentId,
    String program,
    String semesterLabel,
    StudentStatus status,
    List<DeanListEntry> deansList,
    List<Announcement> announcements
) {}
