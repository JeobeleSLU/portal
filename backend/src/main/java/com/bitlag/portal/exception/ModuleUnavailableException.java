package com.bitlag.portal.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

/***
 * Thrown when a module is disabled via feature flag.
 * Mapped to 501 with RFC7807 type {@code MODULE_NOT_AVAILABLE}.
 */
@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
public class ModuleUnavailableException extends RuntimeException {

    public ModuleUnavailableException(String moduleName) {
        super("Module '%s' is not available (feature flag disabled)".formatted(moduleName));
    }
}
