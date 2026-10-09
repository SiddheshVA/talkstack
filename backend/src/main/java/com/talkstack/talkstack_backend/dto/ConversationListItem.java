package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.PracticeSession;
import org.jspecify.annotations.Nullable;

import java.time.LocalDateTime;

public record ConversationListItem(
        Long sessionId,
        String topic,
        boolean ended,
        LocalDateTime startedAt,
        @Nullable Integer durationSeconds,
        @Nullable Double fluencyScore,
        @Nullable Double grammarScore,
        @Nullable Double vocabularyScore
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
