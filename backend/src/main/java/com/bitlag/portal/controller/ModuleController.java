package com.bitlag.portal.controller;

import com.bitlag.portal.dto.ApiResponse;
import com.bitlag.portal.dto.AttendanceDataDto;
import com.bitlag.portal.dto.CurriculumDataDto;
import com.bitlag.portal.dto.DashboardDataDto;
import com.bitlag.portal.dto.GradesDataDto;
import com.bitlag.portal.dto.ScheduleDataDto;
import com.bitlag.portal.dto.SoaDataDto;
import com.bitlag.portal.dto.TranscriptDataDto;
import com.bitlag.portal.service.CurrentStudentService;
import com.bitlag.portal.service.PortalQueryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read endpoints for the seven portal modules.
 *
 * <p>Every response is the {@code { data, meta }} envelope. A missing snapshot is answered with an
 * empty payload and {@code meta.stale=true} — never a 404 — so the frontend can render an empty
 * state and trigger {@code POST /api/sync}. Disabled modules answer 501.</p>
 */
@RestController
@RequestMapping("/api")
@Tag(name = "Modules", description = "Snapshot reads for the legacy portal modules")
@RequiredArgsConstructor
public class ModuleController {

    private static final String SEMESTER_PARAM = "semester";

    private final CurrentStudentService currentStudentService;
    private final PortalQueryService queryService;

    @GetMapping("/dashboard")
    @Operation(summary = "Dashboard snapshot (announcements, Dean's List, enrollment status)")
    public ApiResponse<DashboardDataDto> dashboard(
            @RequestParam(name = SEMESTER_PARAM, required = false) String semester) {
        return queryService.dashboard(currentStudentId(), semester);
    }

    @GetMapping("/grades")
    @Operation(summary = "Grade records for the current snapshot")
    public ApiResponse<GradesDataDto> grades(
            @RequestParam(name = SEMESTER_PARAM, required = false) String semester) {
        return queryService.grades(currentStudentId(), semester);
    }

    @GetMapping("/attendance")
    @Operation(summary = "Attendance incidents (absences and lates)")
    public ApiResponse<AttendanceDataDto> attendance(
            @RequestParam(name = SEMESTER_PARAM, required = false) String semester) {
        return queryService.attendance(currentStudentId(), semester);
    }

    @GetMapping("/transcript")
    @Operation(summary = "Transcript of records grouped by term")
    public ApiResponse<TranscriptDataDto> transcript(
            @RequestParam(name = SEMESTER_PARAM, required = false) String semester) {
        return queryService.transcript(currentStudentId(), semester);
    }

    @GetMapping("/curriculum")
    @Operation(summary = "Curriculum checklist (panels → terms → courses)")
    public ApiResponse<CurriculumDataDto> curriculum(
            @RequestParam(name = SEMESTER_PARAM, required = false) String semester) {
        return queryService.curriculum(currentStudentId(), semester);
    }

    @GetMapping("/schedule")
    @Operation(summary = "Class schedule (feature flagged — 501 while disabled)")
    public ApiResponse<ScheduleDataDto> schedule(
            @RequestParam(name = SEMESTER_PARAM, required = false) String semester) {
        return queryService.schedule(currentStudentId(), semester);
    }

    @GetMapping("/soa")
    @Operation(summary = "Statement of accounts (feature flagged — 501 while disabled)")
    public ApiResponse<SoaDataDto> soa(
            @RequestParam(name = SEMESTER_PARAM, required = false) String semester) {
        return queryService.soa(currentStudentId(), semester);
    }

    /** Identity comes from the portal session, never from the request. */
    private Long currentStudentId() {
        return currentStudentService.requireCurrentStudent().getId();
    }
}
