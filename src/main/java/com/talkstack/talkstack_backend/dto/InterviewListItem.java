package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.enums.InterviewDifficulty;
import com.talkstack.talkstack_backend.entity.enums.InterviewMode;
import com.talkstack.talkstack_backend.entity.enums.RoundType;

import java.time.LocalDateTime;

public record InterviewListItem(
        Long sessionId,
        String role,
        RoundType roundType,
        InterviewDifficulty difficulty,
        InterviewMode mode,
        boolean ended,
        LocalDateTime startedAt,
        Double contentScore,
        Double fluencyScore,
        Double grammarScore,
        Double vocabularyScore
) {
    public static InterviewListItem from(PracticeSession s) {
        return new InterviewListItem(s.getId(), s.getInterviewRole(), s.getRoundType(), s.getInterviewDifficulty(),
                s.getInterviewMode(), s.getEndedAt() != null, s.getStartedAt(), s.getContentScore(),
                s.getFluencyScore(), s.getGrammarScore(), s.getVocabularyScore());
    }
}
