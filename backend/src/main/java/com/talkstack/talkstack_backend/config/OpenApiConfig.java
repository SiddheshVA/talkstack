package com.talkstack.talkstack_backend.config;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import io.swagger.v3.oas.models.media.Schema;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.beans.factory.annotation.AnnotatedBeanDefinition;
import org.springframework.beans.factory.config.BeanDefinition;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.ClassUtils;

import java.lang.reflect.RecordComponent;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * OpenAPI description for Swagger UI and the frontend's generated types (enabled only with the dev profile).
 * Every endpoint needs a JWT except /api/auth/**; use "Authorize" in Swagger UI with the token from /api/auth/login.
 */
@Slf4j
@Configuration
@OpenAPIDefinition(
        info = @Info(title = "TalkStack API", version = "v1",
                description = "Spoken English and interview practice for software engineers. See docs/API.md."),
        security = @SecurityRequirement(name = OpenApiConfig.BEARER))
@SecurityScheme(name = OpenApiConfig.BEARER, type = SecuritySchemeType.HTTP, scheme = "bearer", bearerFormat = "JWT")
public class OpenApiConfig {

    public static final String BEARER = "bearerAuth";
    private static final String DTO_PACKAGE = "com.talkstack.talkstack_backend.dto";

    /**
     * Springdoc cannot tell which record fields are required or nullable, so it marks every field optional.
     * For response DTOs this sets: every field required (Jackson always writes it), and only components marked
     * {@code @Nullable} accept null. In @JsonInclude(NON_NULL) classes a @Nullable field may be absent, so it
     * is not required. Request DTOs keep springdoc's own rules (from the validation annotations).
     */
    @Bean
    public OpenApiCustomizer requiredAndNullableResponseFields() {
        Map<String, Class<?>> dtoRecords = dtoRecordsBySimpleName();
        return openApi -> {
            if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null) {
                return;
            }
            openApi.getComponents().getSchemas().forEach((name, schema) -> {
                Class<?> type = dtoRecords.get(name.startsWith("PageResponse") ? "PageResponse" : name);
                if (type != null && !isRequestType(type)) {
                    applyRecordContract(schema, type);
                }
            });
        };
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private static void applyRecordContract(Schema<?> schema, Class<?> type) {
        Map<String, Schema> properties = schema.getProperties();
        if (properties == null) {
            return;
        }
        JsonInclude include = type.getAnnotation(JsonInclude.class);
        boolean omitsNulls = include != null && include.value() == JsonInclude.Include.NON_NULL;
        List<String> required = new ArrayList<>();
        for (RecordComponent component : type.getRecordComponents()) {
            JsonProperty renamed = component.getAccessor().getAnnotation(JsonProperty.class);
            String jsonName = renamed != null && !renamed.value().isEmpty() ? renamed.value() : component.getName();
            Schema property = properties.get(jsonName);
            if (property == null) {
                continue;
            }
            boolean nullable = component.getAnnotatedType().isAnnotationPresent(Nullable.class);
            if (nullable) {
                properties.put(jsonName, nullableVersion(property));
            }
            if (!(nullable && omitsNulls)) {
                required.add(jsonName);
            }
        }
        schema.setRequired(required);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private static Schema nullableVersion(Schema property) {
        Schema nullType = new Schema<>();
        nullType.setTypes(Set.of("null"));
        if (property.get$ref() != null) {
            Schema ref = new Schema<>();
            ref.set$ref(property.get$ref());
            Schema either = new Schema<>();
            either.setAnyOf(List.of(ref, nullType));
            return either;
        }
        Set<String> types = new LinkedHashSet<>();
        if (property.getTypes() != null) {
            types.addAll(property.getTypes());
        } else if (property.getType() != null) {
            types.add(property.getType());
        }
        types.add("null");
        property.setTypes(types);
        if (property.getEnum() != null && !property.getEnum().contains(null)) {
            property.getEnum().add(null);
        }
        return property;
    }

    private static boolean isRequestType(Class<?> type) {
        for (Class<?> c = type; c != null; c = c.getEnclosingClass()) {
            if (c.getSimpleName().endsWith("Request")) {
                return true;
            }
        }
        return false;
    }

    private static Map<String, Class<?>> dtoRecordsBySimpleName() {
        ClassPathScanningCandidateComponentProvider scanner = new ClassPathScanningCandidateComponentProvider(false) {
            @Override
            protected boolean isCandidateComponent(AnnotatedBeanDefinition beanDefinition) {
                return true; // records and nested records, not just @Component classes
            }
        };
        scanner.addIncludeFilter((reader, factory) -> true);
        Map<String, Class<?>> records = new HashMap<>();
        for (BeanDefinition definition : scanner.findCandidateComponents(DTO_PACKAGE)) {
            Class<?> type = ClassUtils.resolveClassName(definition.getBeanClassName(), OpenApiConfig.class.getClassLoader());
            if (type.isRecord() && records.putIfAbsent(type.getSimpleName(), type) != null) {
                log.warn("Two DTO records named {}: OpenAPI required/nullable rules skipped for it", type.getSimpleName());
                records.put(type.getSimpleName(), null);
            }
        }
        return records;
    }
}
