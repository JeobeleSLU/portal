package com.bitlag.portal.dto;

import java.util.List;

/**
 * Currently authenticated student plus the module capabilities the frontend may render.
 * Returned by both {@code POST /api/auth/login} and {@code GET /api/me}.
 *
 * @param capabilities enabled module names, e.g. {@code ["dashboard", "grades", ...]}
 */
public record MeResponse(
        String idNumber,
        String name,
        String program,
        String semesterLabel,
        List<String> capabilities) {
}
