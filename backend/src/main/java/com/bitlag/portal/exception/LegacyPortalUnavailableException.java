package com.bitlag.portal.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

/***
 * Thrown when the legacy portal is unreachable or returns an error.
 * Mapped to 502 with RFC7807 type {@code UPSTREAM_UNAVAILABLE}.
 */
@ResponseStatus(HttpStatus.BAD_GATEWAY)
public class LegacyPortalUnavailableException extends RuntimeException {

    public LegacyPortalUnavailableException(String message) {
        super(message);
    }

    public LegacyPortalUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
