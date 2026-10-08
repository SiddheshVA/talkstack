package com.talkstack.talkstack_backend.dto.dashboard;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record DashboardWeakAreasResponse(
        // Weaknesses from the 5 most recent level assessments / scored sessions, most frequent first
        List<Weakness> weaknesses,
        // Top 3 mistake types since mistakeTypesFrom (last 30 days)
        List<DashboardMistakesResponse.TypeCount> topMistakeTypes,
        LocalDate mistakeTypesFrom
) {
    /** text is the most recent wording of the weakness. */
    public record Weakness(
            String text,
            long count,
            LocalDateTime lastSeen
    ) {
    }
}
