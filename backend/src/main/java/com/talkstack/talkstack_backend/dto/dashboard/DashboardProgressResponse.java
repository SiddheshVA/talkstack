package com.talkstack.talkstack_backend.dto.dashboard;

import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import org.jspecify.annotations.Nullable;

import java.time.LocalDate;
import java.util.List;

/**
 * Per-day score series (days without activity are omitted). Scores are 0-100.
 */
public record DashboardProgressResponse(
        String range,
        // null for range=all
        @Nullable LocalDate from,
        LocalDate to,
        // Mean per day over conversations, interviews and level tests
        List<SkillPoint> skills,
        // Interview content score (0-100) per day
        List<DatePoint> interviewContent,
        List<LevelPoint> levelHistory
) {
    public record SkillPoint(
            LocalDate date,
            @Nullable Double fluency,
            @Nullable Double grammar,
            @Nullable Double vocabulary
    ) {
    }

    /** levelIndex is 1 (A1) to 6 (C2), for plotting levels on a numeric axis. */
    public record LevelPoint(
            LocalDate date,
            CefrLevel level,
            int levelIndex
    ) {
    }
}
