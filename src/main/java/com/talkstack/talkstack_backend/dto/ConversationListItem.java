package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.PracticeSession;

import java.time.LocalDateTime;

public record ConversationListItem(
        Long sessionId,
        String topic,
        boolean ended,
        LocalDateTime startedAt,
        Integer durationSeconds,
        Double fluencyScore,
        Double grammarScore,
        Double vocabularyScore
) {
    public static ConversationListItem from(PracticeSession session) {
        return new ConversationListItem(
                session.getId(),
                session.getTopic(),
                session.getEndedAt() != null,
                session.getStartedAt(),
                session.getDurationSeconds(),
                session.getFluencyScore(),
                session.getGrammarScore(),
                session.getVocabularyScore()
        );
    }
}
