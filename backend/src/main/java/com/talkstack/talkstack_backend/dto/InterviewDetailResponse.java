package com.talkstack.talkstack_backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import org.jspecify.annotations.Nullable;

import java.util.List;

/**
 * Transcript and results of an interview. For a MOCK interview that has not ended, answers and
 * corrections are null (hidden until the end).
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record InterviewDetailResponse(
        InterviewSummaryResponse session,
        List<ConversationDetailResponse.MessageItem> messages,
        @Nullable List<InterviewAnswerReview> answers,
        @Nullable List<CorrectionItem> corrections
) {
}
