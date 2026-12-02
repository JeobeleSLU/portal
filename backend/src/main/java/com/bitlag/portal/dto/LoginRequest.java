package com.bitlag.portal.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Credentials for the legacy iSLU portal. The password is never persisted — it is only
 * forwarded to the legacy login form.
 */
public record LoginRequest(
        @NotBlank(message = "idNumber is required") String idNumber,
        @NotBlank(message = "password is required")
        @Size(min = 1, max = 200, message = "password must be between 1 and 200 characters")
        String password) {
}
