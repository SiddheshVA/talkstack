package com.talkstack.talkstack_backend.controller;

import com.talkstack.talkstack_backend.support.IntegrationTestBase;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class OpenApiDocsTest {

    /** Default settings: no docs, no Swagger UI, and the removed test endpoint is gone. */
    @Nested
    class Disabled extends IntegrationTestBase {
        @Test
        void docsAndSwaggerUiAreOff() throws Exception {
            getJson("/v3/api-docs", null).andExpect(status().isNotFound());
            getJson("/swagger-ui.html", null).andExpect(status().isNotFound());
        }

        @Test
        void temporaryAiTestEndpointIsRemoved() throws Exception {
            TestUser user = register();
            postJson("/api/ai/test", user, java.util.Map.of("message", "hello")).andExpect(status().isNotFound());
            assertThat(ai.callCount()).isZero();
        }
    }

    /** The settings application-dev.properties uses. */
    @Nested
    @TestPropertySource(properties = {"springdoc.api-docs.enabled=true", "springdoc.swagger-ui.enabled=true"})
    class EnabledLikeTheDevProfile extends IntegrationTestBase {
        @Test
        void specListsTheApiWithJwtAuth() throws Exception {
            JsonNode spec = json(getJson("/v3/api-docs", null).andExpect(status().isOk()).andReturn());
            assertThat(spec.get("info").get("title").asString()).isEqualTo("TalkStack API");
            assertThat(spec.get("components").get("securitySchemes").get("bearerAuth").get("scheme").asString()).isEqualTo("bearer");
            assertThat(spec.get("paths").has("/api/dashboard/summary")).isTrue();
            assertThat(spec.get("paths").has("/api/interviews/{id}/answers")).isTrue();
            assertThat(spec.get("paths").has("/api/ai/test")).isFalse();
            // Auth endpoints are public; everything else needs the bearer token
            assertThat(spec.get("paths").get("/api/auth/login").get("post").get("security").size()).isZero();
            assertThat(spec.get("security").get(0).has("bearerAuth")).isTrue();
        }

        @Test
        void swaggerUiIsServed() throws Exception {
            getJson("/swagger-ui.html", null).andExpect(status().is3xxRedirection());
            getJson("/swagger-ui/index.html", null).andExpect(status().isOk());
        }
    }
}
