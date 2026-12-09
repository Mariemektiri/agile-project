package com.agile.agile_project.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.Map;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI openAPI() {
        return new OpenAPI()
                .addSecurityItem(
                        new SecurityRequirement().addList("BearerAuth")
                )
                .components(
                        new Components().addSecuritySchemes(
                                "BearerAuth",
                                new SecurityScheme()
                                        .name("Authorization")
                                        .type(SecurityScheme.Type.HTTP)
                                        .scheme("bearer")
                                        .bearerFormat("JWT")
                        )
                );
    }

    /**
     * springdoc ajoute "default": "" aux proprietes annotees avec @Schema. Ce defaut est faux
     * (un nombre n'a pas pour defaut une chaine vide) et rend ces champs obligatoires dans les
     * clients generes (openapi-typescript). On le retire.
     */
    @Bean
    public OpenApiCustomizer supprimerLesDefautsVides() {
        return openApi -> {
            if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null) {
                return;
            }
            for (Schema<?> schema : openApi.getComponents().getSchemas().values()) {
                retirerDefautVide(schema);
                Map<String, Schema> properties = schema.getProperties();
                if (properties != null) {
                    properties.values().forEach(OpenApiConfig::retirerDefautVide);
                }
            }
        };
    }

    private static void retirerDefautVide(Schema<?> schema) {
        Object defaut = schema.getDefault();
        if (defaut == null || "".equals(defaut)) {
            schema.setDefault(null);
            schema.setDefaultSetFlag(false);
        }
    }
}
