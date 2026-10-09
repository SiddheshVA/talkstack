package com.talkstack.talkstack_backend.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import org.jspecify.annotations.Nullable;

/**
 * One question with the candidate's answer and its evaluation.
 */
public record InterviewAnswerReview(
        @Nullable String question,
        @JsonProperty("isFollowUp") boolean isFollowUp,
        String answer,
        AnswerEvaluation evaluation
) {
}
