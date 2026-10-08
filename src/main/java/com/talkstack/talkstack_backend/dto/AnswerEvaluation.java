package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.SessionMessage;

/**
 * Evaluation of one interview answer. contentScore is 0-10.
 */
public record AnswerEvaluation(
        Integer contentScore,
        String contentFeedback,
        String communicationFeedback,
        String improvedAnswer
) {
    public static AnswerEvaluation from(SessionMessage answer) {
        return new AnswerEvaluation(answer.getContentScore(), answer.getContentFeedback(),
                answer.getCommunicationFeedback(), answer.getImprovedAnswer());
    }
}
