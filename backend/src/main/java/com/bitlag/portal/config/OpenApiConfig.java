package com.bitlag.portal.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

/***
 * OpenAPI 3 configuration with SpringDoc.
 */
@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI openAPI() {
        return new OpenAPI()
                .servers(List.of(
                        new Server().url("http://localhost:49152").description("Development server"),
                        new Server().url("https://api.portal.example.com").description("Production server")
                ))
                .info(new Info()
                        .title("Modern Student Portal Wrapper API")
                        .version("1.0.0")
                        .description("REST API for the SLU Student Portal Wrapper — wraps legacy iSLU portal via HTML scraping")
                        .license(new License().name("Proprietary").url("https://slu.edu.ph"))
                )
                .components(new Components()
                        .addSecuritySchemes("sessionCookie", new SecurityScheme()
                                .type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.COOKIE)
                                .name(SecurityConfig.SESSION_COOKIE_NAME)
                                .description("Portal session cookie (httpOnly, SameSite=Lax). "
                                        + "Name is owned by SecurityConfig#SESSION_COOKIE_NAME and "
                                        + "must match server.servlet.session.cookie.name."))
                )
                .addSecurityItem(new SecurityRequirement().addList("sessionCookie"));
    }
}
