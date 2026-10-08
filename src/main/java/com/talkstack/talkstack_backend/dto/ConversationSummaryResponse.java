package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.PracticeSession;

import java.time.LocalDateTime;
import java.util.List;

public record ConversationSummaryResponse(
        Long sessionId,
        String topic,
        boolean ended,
        LocalDateTime startedAt,
        LocalDateTime endedAt,
        Integer durationSeconds,
        long userMessageCount,
        Double fluencyScore,
        Double grammarScore,
        Double vocabularyScore,
        String summary,
        List<String> strengths,
        List<String> weaknesses,
        Integer fillerWordCount,
        Double wordsPerMinute
) {
    public static ConversationSummaryResponse from(PracticeSession session, long userMessageCount) {
        return new ConversationSummaryResponse(
                session.getId(),
                session.getTopic(),
                session.getEndedAt() != null,
                session.getStartedAt(),
                session.getEndedAt(),
                session.getDurationSeconds(),
                userMessageCount,
                session.getFluencyScore(),
                session.getGrammarScore(),
                session.getVocabularyScore(),
                session.getSummary(),
                session.getStrengths() == null ? List.of() : session.getStrengths(),
                session.getWeaknesses() == null ? List.of() : session.getWeaknesses(),
                session.getFillerWordCount(),
                session.getWordsPerMinute()
        );
    }
}
