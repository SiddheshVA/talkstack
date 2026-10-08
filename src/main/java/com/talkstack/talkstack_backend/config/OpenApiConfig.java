package com.talkstack.talkstack_backend.config;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import org.springframework.context.annotation.Configuration;

/**
 * OpenAPI description for Swagger UI (enabled only with the dev profile). Every endpoint needs a JWT except
 * /api/auth/**; use "Authorize" in Swagger UI with the token from /api/auth/login.
 */
@Configuration
@OpenAPIDefinition(
        info = @Info(title = "TalkStack API", version = "v1",
                description = "Spoken English and interview practice for software engineers. See docs/API.md."),
        security = @SecurityRequirement(name = OpenApiConfig.BEARER))
@SecurityScheme(name = OpenApiConfig.BEARER, type = SecuritySchemeType.HTTP, scheme = "bearer", bearerFormat = "JWT")
public class OpenApiConfig {

    public static final String BEARER = "bearerAuth";
}
