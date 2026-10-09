package com.talkstack.talkstack_backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.jspecify.annotations.Nullable;

import java.util.List;

/**
 * Response to an interview answer. In MOCK mode only the next question and progress are returned;
 * evaluation, corrections and spoken-English checks stay hidden (null) until the interview ends.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record InterviewAnswerResponse(
        String nextQuestion,
        @JsonProperty("isFollowUp") boolean isFollowUp,
        boolean interviewComplete,
        int mainQuestionsAnswered,
        int questionCount,
        @Nullable AnswerEvaluation evaluation,
        @Nullable List<CorrectionItem> corrections,
        @Nullable List<String> fillerWords,
        @Nullable List<String> dailyWordsUsed
) {
}
