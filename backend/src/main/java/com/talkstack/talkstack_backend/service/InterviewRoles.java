package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.entity.enums.InterviewDifficulty;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

/**
 * Roles the interview practice supports, and what each difficulty means.
 */
public final class InterviewRoles {

    public static final List<String> ALL = List.of(
            "Java Backend Developer",
            "Frontend Developer",
            "Full Stack Developer",
            "SDE-1",
            "Data Engineer",
            "DevOps Engineer"
    );

    private InterviewRoles() {
    }

    /** The canonical role name, matched case-insensitively. */
    public static Optional<String> find(String role) {
        if (role == null) {
            return Optional.empty();
        }
        String wanted = role.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
        return ALL.stream().filter(r -> r.toLowerCase(Locale.ROOT).equals(wanted)).findFirst();
    }

    public static String describe(InterviewDifficulty difficulty) {
        return switch (difficulty) {
            case FRESHER -> "a fresh graduate with little or no professional experience";
            case JUNIOR -> "a candidate with 1-2 years of professional experience";
            case MID -> "a candidate with 3-5 years of professional experience";
        };
    }
}
