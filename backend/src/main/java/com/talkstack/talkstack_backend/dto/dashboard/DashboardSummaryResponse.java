package com.talkstack.talkstack_backend.dto.dashboard;

import com.talkstack.talkstack_backend.entity.enums.AssessmentType;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import org.jspecify.annotations.Nullable;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Map;

public record DashboardSummaryResponse(
        String name,
        @Nullable CefrLevel currentLevel,
        // No level yet: the frontend should send the user to the level test
        boolean levelTestRequired,
        @Nullable LatestAssessment latestAssessment,
        @Nullable LevelProgress levelProgress,
        // The latest assessment is 7 or more days old: prompt the weekly re-test
        boolean levelRecheckDue,
        Streak streak,
        Today today,
        Totals totals,
        ThisWeek thisWeek
) {
    public record LatestAssessment(
            CefrLevel level,
            AssessmentType type,
            @Nullable Double fluencyScore,
            @Nullable Double grammarScore,
            @Nullable Double vocabularyScore,
            @Nullable Double pronunciationScore,
            LocalDateTime assessedAt
    ) {
    }

    /**
     * Progress through the current CEFR band. averageScore is the mean of fluency, grammar and vocabulary
     * over the latest level assessment and every scored conversation and interview since then (each counts
     * once); progressPercent = (averageScore - band start) / (next level start - band start), clamped 0-100.
     * Bands (as used by the AI graders): A1 0-20, A2 21-40, B1 41-60, B2 61-75, C1 76-90, C2 91-100.
     */
    public record LevelProgress(
            CefrLevel currentLevel,
            @Nullable CefrLevel nextLevel,
            double averageScore,
            int basedOnScores,
            int bandStart,
            @Nullable Integer nextLevelStartsAt,
            double progressPercent,
            double pointsToNextLevel
    ) {
    }

    public record Streak(
            // currentStreak, or 0 if the user was last active before yesterday
            int displayStreak,
            int currentStreak,
            int longestStreak,
            @Nullable LocalDate lastActiveDate
    ) {
    }

    public record Today(
            LocalDate date,
            int dailyWordsLearned,
            int dailyWordsAssigned,
            int dailyWordsGoal,
            double practiceMinutes
    ) {
    }

    public record Totals(
            // Finished sessions per mode (CONVERSATION, INTERVIEW, LEVEL_TEST)
            Map<String, Long> sessionsByMode,
            long sessions,
            double practiceMinutes,
            // Voice answers only (speakingSeconds); 0 until voice input is used
            double minutesSpoken,
            long wordsLearned,
            // Finished interviews where every main question was answered
            long interviewsCompleted
    ) {
    }

    /** Calendar week, Monday to Sunday (Asia/Kolkata). */
    public record ThisWeek(
            LocalDate weekStart,
            long sessions,
            double practiceMinutes
    ) {
    }
}
