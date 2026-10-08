package com.talkstack.talkstack_backend.ai;

import java.util.List;

/**
 * Structured output for one interview answer: evaluation, English corrections and the interviewer's next message.
 * Whether the interview is complete is decided by the server; {@code interviewComplete} is only the AI's view.
 */
public record InterviewTurnResult(
        Evaluation evaluation,
        List<AiMistake> corrections,
        String nextQuestion,
        Boolean followUp,
        Boolean interviewComplete
) {
    public record Evaluation(
            Integer contentScore,
            String contentFeedback,
            String communicationFeedback,
            String improvedAnswer
    ) {
    }

    public boolean isComplete() {
        return nextQuestion != null && !nextQuestion.isBlank()
                && evaluation != null
                && evaluation.contentScore() != null && evaluation.contentScore() >= 0 && evaluation.contentScore() <= 10
                && evaluation.contentFeedback() != null && !evaluation.contentFeedback().isBlank()
                && evaluation.improvedAnswer() != null && !evaluation.improvedAnswer().isBlank();
    }
}
