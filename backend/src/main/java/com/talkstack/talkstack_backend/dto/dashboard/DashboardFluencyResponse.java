package com.talkstack.talkstack_backend.dto.dashboard;

import org.jspecify.annotations.Nullable;

import java.time.LocalDate;
import java.util.List;

public record DashboardFluencyResponse(
        String range,
        @Nullable LocalDate from,
        LocalDate to,
        // Average filler words per finished conversation / interview, per day
        List<SessionPoint> fillersPerSession,
        // Filler words per spoken minute, per day; only days with voice answers (speakingSeconds)
        List<DatePoint> fillersPerMinute,
        // Average words per minute, per day; only sessions where it was measured
        List<DatePoint> wordsPerMinute,
        List<WordCount> topFillerWords
) {
    public record SessionPoint(
            LocalDate date,
            @Nullable Double value,
            long sessions
    ) {
    }

    public record WordCount(
            String word,
            long count
    ) {
    }
}
