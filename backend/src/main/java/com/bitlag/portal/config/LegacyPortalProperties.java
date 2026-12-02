package com.bitlag.portal.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import java.time.Duration;

/***
 * Configuration properties for legacy portal integration.
 * Binds to {@code portal.legacy.*} and {@code portal.modules.*}.
 */
@Validated
@ConfigurationProperties(prefix = "portal")
public record LegacyPortalProperties(

        @NotNull Legacy legacy,
        @NotNull Modules modules
) {

    /*** Legacy portal connection settings. */
    public record Legacy(
            @NotBlank @Pattern(regexp = "^https?://.+") String baseUrl,
            @NotBlank String loginSubmitPath,
            @Min(100) int connectTimeoutMs,
            @Min(100) int readTimeoutMs,
            @Min(0) int throttleMs,
            @NotBlank String userAgent,
            @Min(0) int maxRetries,
            @Min(0) int retryBackoffMs
    ) {
        public Duration connectTimeout() { return Duration.ofMillis(connectTimeoutMs); }
        public Duration readTimeout() { return Duration.ofMillis(readTimeoutMs); }
        public Duration throttle() { return Duration.ofMillis(throttleMs); }
        public Duration retryBackoff() { return Duration.ofMillis(retryBackoffMs); }
    }

    /*** Module feature flags. */
    public record Modules(
            @NotNull ModuleFlag schedule,
            @NotNull ModuleFlag soa
    ) {}

    /*** Individual module flag. */
    public record ModuleFlag(
            boolean enabled
    ) {}
}
