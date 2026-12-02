package com.bitlag.portal.security;

/**
 * HTTP session attribute keys shared by {@code AuthService} and
 * {@link SessionAuthenticationFilter}.
 */
public final class SessionKeys {

    /** {@code Long} primary key of the {@code student} row. Presence marks a logged-in session. */
    public static final String PORTAL_STUDENT_ID = "PORTAL_STUDENT_ID";

    /** Student full name as scraped from the dashboard. */
    public static final String PORTAL_STUDENT_NAME = "PORTAL_STUDENT_NAME";

    /** Program + year, e.g. {@code "BSIT 4"}. */
    public static final String PORTAL_STUDENT_PROGRAM = "PORTAL_STUDENT_PROGRAM";

    /** Semester label shown by the portal, e.g. {@code "FIRST SEMESTER, 2026-2027"}. */
    public static final String PORTAL_SEMESTER_LABEL = "PORTAL_SEMESTER_LABEL";

    private SessionKeys() {
    }
}
