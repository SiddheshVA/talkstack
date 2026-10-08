package com.talkstack.talkstack_backend.controller;

import com.talkstack.talkstack_backend.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AuthIntegrationTest extends IntegrationTestBase {

    private static final Map<String, String> ALICE = Map.of("name", "Alice", "email", "Alice@Example.com", "password", "Password123");

    @Test
    void registerReturnsTokenAndUserWithoutPasswordHash() throws Exception {
        postJson("/api/auth/register", null, ALICE)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andExpect(jsonPath("$.user.email").value("alice@example.com")) // normalised
                .andExpect(content().string(not(containsString("passwordHash"))));
    }

    @Test
    void duplicateEmailIsConflictCaseInsensitive() throws Exception {
        postJson("/api/auth/register", null, ALICE).andExpect(status().isCreated());
        postJson("/api/auth/register", null, Map.of("name", "A", "email", "alice@example.com", "password", "Password123"))
                .andExpect(status().isConflict());
    }

    @Test
    void loginWithCorrectAndWrongPassword() throws Exception {
        postJson("/api/auth/register", null, ALICE);
        postJson("/api/auth/login", null, Map.of("email", "alice@example.com", "password", "Password123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());
        postJson("/api/auth/login", null, Map.of("email", "alice@example.com", "password", "WrongPass1"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Invalid email or password"));
        postJson("/api/auth/login", null, Map.of("email", "nobody@example.com", "password", "Password123"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void validationErrorsListEveryField() throws Exception {
        postJson("/api/auth/register", null, Map.of("name", " ", "email", "not-an-email", "password", "short"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.name").exists())
                .andExpect(jsonPath("$.fieldErrors.email").exists())
                .andExpect(jsonPath("$.fieldErrors.password").exists());
    }

    @Test
    void meRequiresAValidToken() throws Exception {
        TestUser user = register();
        getJson("/api/users/me", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(user.email()))
                .andExpect(jsonPath("$.currentStreak").value(0))
                .andExpect(content().string(not(containsString("passwordHash"))));
        getJson("/api/users/me", null)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("Authentication required"))
                .andExpect(jsonPath("$.timestamp").isNotEmpty()); // same shape as every other error
        getJson("/api/users/me", new TestUser(user.email(), "not.a.jwt")).andExpect(status().isUnauthorized());
    }

    @Test
    void malformedJsonIsBadRequest() throws Exception {
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/auth/login")
                        .contentType("application/json").content("{bad json"))
                .andExpect(status().isBadRequest());
    }
}
