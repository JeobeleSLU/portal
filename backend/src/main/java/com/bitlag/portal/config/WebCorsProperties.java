package com.bitlag.portal.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

/***
 * CORS settings for the REST API.
 * Binds to {@code spring.web.cors.*} so container/deployment environments can
 * override the frontend origin (e.g. {@code SPRING_WEB_CORS_ALLOWED_ORIGINS})
 * without rebuilding the application.
 */
@Validated
@ConfigurationProperties(prefix = "spring.web.cors")
public record WebCorsProperties(

        @NotEmpty List<String> allowedOrigins,
        @NotEmpty List<String> allowedMethods,
        @NotEmpty List<String> allowedHeaders,
        boolean allowCredentials,
        @Min(0) long maxAge
) {}
