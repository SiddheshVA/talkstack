package com.talkstack.talkstack_backend.dto.dashboard;

import com.talkstack.talkstack_backend.entity.enums.MistakeType;
import org.jspecify.annotations.Nullable;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record DashboardMistakesResponse(
        String range,
        @Nullable LocalDate from,
        LocalDate to,
        // Every mistake type, including those with 0. Includes daily word practice mistakes
        List<TypeCount> byType,
        List<RepeatedMistake> topRepeated,
        // Mistakes made in sessions / finished sessions, per calendar week (Monday start); excludes daily word practice
        List<WeekPoint> weeklyTrend
) {
    public record TypeCount(
            MistakeType type,
            long count
    ) {
    }

    /**
     * text is the normalised original text (lower case, single spaces, no trailing punctuation);
     * correctedText is the most common correction for it. Includes daily word practice mistakes.
     */
    public record RepeatedMistake(
            String text,
            @Nullable String correctedText,
            MistakeType type,
            long count,
            LocalDateTime lastSeen
    ) {
    }

    public record WeekPoint(
            LocalDate weekStart,
            long mistakes,
            long sessions,
            double mistakesPerSession
    ) {
    }
}
