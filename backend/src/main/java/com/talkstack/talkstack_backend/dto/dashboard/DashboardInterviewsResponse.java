package com.talkstack.talkstack_backend.dto.dashboard;

import com.talkstack.talkstack_backend.entity.enums.RoundType;
import org.jspecify.annotations.Nullable;

import java.time.LocalDate;
import java.util.List;

/**
 * Interview results. Averages use finished interviews with a content score (0-100).
 */
public record DashboardInterviewsResponse(
        List<Group> byRole,
        List<Group> byRoundType,
        List<RecentInterview> recent,
        // Lowest average among round types with at least 2 scored interviews; null if none
        @Nullable Group weakestRoundType
) {
    public record Group(
            String name,
            long interviews,
            double averageContentScore
    ) {
    }

    public record RecentInterview(
            Long sessionId,
            LocalDate date,
            String role,
            RoundType roundType,
            @Nullable Double contentScore
    ) {
    }
}
