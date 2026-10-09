package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.SessionMessage;
import org.jspecify.annotations.Nullable;

/**
 * Evaluation of one interview answer. contentScore is 0-10.
 */
public record AnswerEvaluation(
        @Nullable Integer contentScore,
        @Nullable String contentFeedback,
        @Nullable String communicationFeedback,
        @Nullable String improvedAnswer
) {
    public static AnswerEvaluation from(SessionMessage answer) {
        return new AnswerEvaluation(answer.getContentScore(), answer.getContentFeedback(),
                answer.getCommunicationFeedback(), answer.getImprovedAnswer());
    }
}
