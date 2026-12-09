package com.bitlag.portal.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * Credentials for the dev-only login bypass. Only the student id number is required — the
 * password is intentionally absent because the bypass authenticates against the locally seeded
 * demo account rather than the legacy portal.
 *
 * <p><strong>Dev-only.</strong> {@link DevAuthController} is gated behind the {@code dev} profile,
 * so this endpoint never exists in production.
 */
public record DevLoginRequest(
        @NotBlank(message = "idNumber is required") String idNumber) {
}
