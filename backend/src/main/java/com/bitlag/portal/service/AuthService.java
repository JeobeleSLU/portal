package com.bitlag.portal.service;

import com.bitlag.portal.config.LegacyPortalProperties;
import com.bitlag.portal.config.SecurityConfig;
import com.bitlag.portal.dto.LoginRequest;
import com.bitlag.portal.dto.MeResponse;
import com.bitlag.portal.entity.Student;
import com.bitlag.portal.integration.legacy.client.LegacyHttpClient;
import com.bitlag.portal.integration.legacy.dto.DashboardData;
import com.bitlag.portal.integration.legacy.parser.HomeParser;
import com.bitlag.portal.mapper.PortalMapper;
import com.bitlag.portal.exception.LegacySessionExpiredException;
import com.bitlag.portal.repository.StudentRepository;
import com.bitlag.portal.security.SessionKeys;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.jsoup.nodes.Document;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

/**
 * Owns the login/logout lifecycle and the {@code /api/me} projection.
 *
 * <p>Authentication happens once against the legacy portal; afterwards the wrapper only needs the
 * portal session id to reach the per-user cookie jar held by {@link LegacyHttpClient}, plus the
 * {@code student} row for profile data. No credentials are stored anywhere.</p>
 */
@Service
@RequiredArgsConstructor
public class AuthService {

    private static final int FULL_NAME_MAX = 150;
    private static final int PROGRAM_MAX = 100;
    private static final int CURRICULUM_TERM_MAX = 50;

    /** Session cookie name — single source of truth is {@link SecurityConfig#SESSION_COOKIE_NAME}. */
    private static final String SESSION_COOKIE = SecurityConfig.SESSION_COOKIE_NAME;

    private static final List<String> BASE_CAPABILITIES =
            List.of("dashboard", "grades", "attendance", "transcript", "curriculum");

    private final LegacyHttpClient legacyHttpClient;
    private final LegacyPortalProperties properties;
    private final HomeParser homeParser;
    private final StudentRepository studentRepository;
    private final SemesterLabelResolver semesterLabelResolver;
    private final CurrentStudentService currentStudentService;

    /**
     * Authenticates against the legacy portal, materialises/updates the {@link Student} row and
     * publishes the portal identity into the HTTP session.
     *
     * @throws com.bitlag.portal.exception.LegacySessionExpiredException  bad credentials
     * @throws com.bitlag.portal.exception.LegacyPortalUnavailableException portal unreachable
     */
    @Transactional
    public MeResponse login(LoginRequest request, HttpSession session) {
        String sessionId = session.getId();

        legacyHttpClient.login(request.idNumber(), request.password(), sessionId);

        LegacyHttpClient.UserCookieJar cookieJar = legacyHttpClient.getCookieJar(sessionId);
        Document homePage = legacyHttpClient.get(
                properties.legacy().baseUrl() + homeParser.getPath(), cookieJar);
        String semesterLabel = semesterLabelResolver.resolve(homePage);
        DashboardData dashboard = homeParser.parse(homePage, semesterLabel);

        Student student = upsertStudent(request.idNumber(), dashboard, semesterLabel);

        session.setAttribute(SessionKeys.PORTAL_STUDENT_ID, student.getId());
        session.setAttribute(SessionKeys.PORTAL_STUDENT_NAME, student.getFullName());
        session.setAttribute(SessionKeys.PORTAL_STUDENT_PROGRAM, student.getProgram());
        session.setAttribute(SessionKeys.PORTAL_SEMESTER_LABEL, semesterLabel);

        return new MeResponse(student.getIdNumber(), student.getFullName(), student.getProgram(),
                semesterLabel, capabilities());
    }

    /**
     * Dev-only login bypass. Authenticates against the locally seeded demo account instead of the
     * legacy portal — no network call, no cookie jar, no password check.
     *
     * <p><strong>Dev-only.</strong> Only reachable through {@link DevAuthController}, which is
     * gated behind the {@code dev} profile. The requested id number must match a seeded student
     * row (see {@link com.bitlag.portal.config.DataInitializer#DEMO_ID_NUMBER}); otherwise login
     * fails with {@link LegacySessionExpiredException}.
     *
     * @param idNumber the seeded demo id number (e.g. {@code 0000-0001})
     * @param session the HTTP session to populate
     * @return a {@link MeResponse} for the seeded student
     * @throws LegacySessionExpiredException when no seeded student matches {@code idNumber}
     */
    @Transactional
    public MeResponse devLogin(String idNumber, HttpSession session) {
        Student student = studentRepository.findByIdNumber(idNumber)
                .orElseThrow(() -> new LegacySessionExpiredException(
                        "No seeded student for id number %s — is the dev profile seeded?".formatted(idNumber)));

        String semesterLabel = student.getCurriculumTerm() != null && !student.getCurriculumTerm().isBlank()
                ? student.getCurriculumTerm()
                : SemesterLabelResolver.UNKNOWN;

        session.setAttribute(SessionKeys.PORTAL_STUDENT_ID, student.getId());
        session.setAttribute(SessionKeys.PORTAL_STUDENT_NAME, student.getFullName());
        session.setAttribute(SessionKeys.PORTAL_STUDENT_PROGRAM, student.getProgram());
        session.setAttribute(SessionKeys.PORTAL_SEMESTER_LABEL, semesterLabel);

        return new MeResponse(student.getIdNumber(), student.getFullName(), student.getProgram(),
                semesterLabel, capabilities());
    }

    /**
     * Drops the legacy cookie jar, invalidates the HTTP session and expires the session cookie.
     *
     * @param session may be {@code null} when the client calls logout without a session
     */
    public void logout(HttpSession session, HttpServletResponse response) {
        if (session != null) {
            legacyHttpClient.removeCookieJar(session.getId());
            try {
                session.invalidate();
            } catch (IllegalStateException alreadyInvalidated) {
                // Session was already gone; nothing to do.
            }
        }
        if (response != null) {
            Cookie cookie = new Cookie(SESSION_COOKIE, "");
            cookie.setPath("/");
            cookie.setHttpOnly(true);
            cookie.setMaxAge(0);
            response.addCookie(cookie);
        }
    }

    /**
     * Projects the current session into a {@link MeResponse}, falling back to the security context
     * (and therefore a database lookup) when the session attributes are unavailable.
     */
    @Transactional(readOnly = true)
    public MeResponse currentMe(HttpSession session) {
        Object studentIdAttribute = session == null ? null : session.getAttribute(SessionKeys.PORTAL_STUDENT_ID);
        if (studentIdAttribute instanceof Long studentId) {
            Student student = studentRepository.findById(studentId).orElse(null);
            if (student != null) {
                return new MeResponse(
                        student.getIdNumber(),
                        stringAttribute(session, SessionKeys.PORTAL_STUDENT_NAME, student.getFullName()),
                        stringAttribute(session, SessionKeys.PORTAL_STUDENT_PROGRAM, student.getProgram()),
                        stringAttribute(session, SessionKeys.PORTAL_SEMESTER_LABEL, student.getCurriculumTerm()),
                        capabilities());
            }
        }

        Student student = currentStudentService.requireCurrentStudent();
        return new MeResponse(student.getIdNumber(), student.getFullName(), student.getProgram(),
                student.getCurriculumTerm(), capabilities());
    }

    /**
     * Module capabilities the frontend may render. Feature-flagged modules are only advertised
     * when their {@code portal.modules.*.enabled} flag is on.
     */
    public List<String> capabilities() {
        List<String> capabilities = new ArrayList<>(BASE_CAPABILITIES);
        if (properties.modules().schedule().enabled()) {
            capabilities.add("schedule");
        }
        if (properties.modules().soa().enabled()) {
            capabilities.add("soa");
        }
        return List.copyOf(capabilities);
    }

    // ---------------------------------------------------------------------
    // Internals
    // ---------------------------------------------------------------------

    private Student upsertStudent(String idNumber, DashboardData dashboard, String semesterLabel) {
        Student student = studentRepository.findByIdNumber(idNumber).orElseGet(Student::new);
        student.setIdNumber(idNumber);

        String name = PortalMapper.textOrNull(dashboard.studentName());
        if (name == null || "Unknown".equalsIgnoreCase(name)) {
            name = PortalMapper.textOrNull(student.getFullName());
        }
        student.setFullName(truncate(name != null ? name : idNumber, FULL_NAME_MAX));

        String program = PortalMapper.textOrNull(dashboard.program());
        if (program == null && dashboard.status() != null) {
            program = PortalMapper.textOrNull(dashboard.status().programYear());
        }
        if (program != null) {
            student.setProgram(truncate(program, PROGRAM_MAX));
        }

        if (semesterLabel != null && !semesterLabel.isBlank()
                && !SemesterLabelResolver.UNKNOWN.equals(semesterLabel)) {
            student.setCurriculumTerm(truncate(semesterLabel, CURRICULUM_TERM_MAX));
        }

        return studentRepository.save(student);
    }

    private static String stringAttribute(HttpSession session, String key, String fallback) {
        if (session != null && session.getAttribute(key) instanceof String value && !value.isBlank()) {
            return value;
        }
        return fallback;
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max);
    }
}
