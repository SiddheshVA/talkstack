package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.enums.InterviewDifficulty;
import com.talkstack.talkstack_backend.entity.enums.InterviewMode;
import com.talkstack.talkstack_backend.entity.enums.RoundType;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Interview session overview and final scores (contentScore and English scores are 0-100).
 */
public record InterviewSummaryResponse(
        Long sessionId,
        String role,
        RoundType roundType,
        InterviewDifficulty difficulty,
        InterviewMode mode,
        int questionCount,
        int mainQuestionsAnswered,
        boolean ended,
        LocalDateTime startedAt,
        LocalDateTime endedAt,
        Integer durationSeconds,
        Double contentScore,
        Double fluencyScore,
        Double grammarScore,
        Double vocabularyScore,
        String summary,
        List<String> strengths,
        List<String> weaknesses,
        List<String> improvementTips,
        Integer fillerWordCount,
        Double wordsPerMinute
) {
    public static InterviewSummaryResponse from(PracticeSession s) {
        return new InterviewSummaryResponse(
                s.getId(),
                s.getInterviewRole(),
                s.getRoundType(),
                s.getInterviewDifficulty(),
                s.getInterviewMode(),
                s.getQuestionCount() == null ? 0 : s.getQuestionCount(),
                s.getMainQuestionsAnswered(),
                s.getEndedAt() != null,
                s.getStartedAt(),
                s.getEndedAt(),
                s.getDurationSeconds(),
                s.getContentScore(),
                s.getFluencyScore(),
                s.getGrammarScore(),
                s.getVocabularyScore(),
                s.getSummary(),
                orEmpty(s.getStrengths()),
                orEmpty(s.getWeaknesses()),
                orEmpty(s.getImprovementTips()),
                s.getFillerWordCount(),
                s.getWordsPerMinute()
        );
    }

    private static List<String> orEmpty(List<String> items) {
        return items == null ? List.of() : items;
    }
}
