package com.bitlag.portal.service;

import com.bitlag.portal.entity.Student;
import com.bitlag.portal.exception.LegacySessionExpiredException;
import com.bitlag.portal.repository.StudentRepository;
import com.bitlag.portal.security.PortalPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

/**
 * Resolves the {@link Student} bound to the current request.
 *
 * <p>Controllers never trust a client-supplied student id: the identity comes from the
 * {@link PortalPrincipal} that {@code SessionAuthenticationFilter} published from the portal
 * session.</p>
 */
@Service
@RequiredArgsConstructor
public class CurrentStudentService {

    private final StudentRepository studentRepository;

    /**
     * @return the student row for the authenticated session
     * @throws LegacySessionExpiredException (HTTP 401) when the request is anonymous or the
     *                                       student row has disappeared
     */
    public Student requireCurrentStudent() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof PortalPrincipal principal)
                || principal.studentId() == null) {
            throw new LegacySessionExpiredException("No authenticated portal session");
        }

        return studentRepository.findById(principal.studentId())
                .orElseThrow(() -> new LegacySessionExpiredException(
                        "Student %d from the session no longer exists".formatted(principal.studentId())));
    }
}
