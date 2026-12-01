package com.bitlag.portal.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

/***
 * Thrown when the legacy portal session has expired (received login page or 302 to login).
 * Mapped to 401 with RFC7807 type {@code LEGACY_SESSION_EXPIRED}.
 */
@ResponseStatus(HttpStatus.UNAUTHORIZED)
public class LegacySessionExpiredException extends RuntimeException {

    public LegacySessionExpiredException(String message) {
        super(message);
    }

    public LegacySessionExpiredException(String message, Throwable cause) {
        super(message, cause);
    }
}
