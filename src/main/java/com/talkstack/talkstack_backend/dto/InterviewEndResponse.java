package com.talkstack.talkstack_backend.dto;

import java.util.List;

/**
 * Final results. This is where MOCK interviews reveal the per-answer evaluations.
 */
public record InterviewEndResponse(
        InterviewSummaryResponse session,
        List<InterviewAnswerReview> answers,
        List<CorrectionItem> corrections,
        int currentStreak
) {
}
