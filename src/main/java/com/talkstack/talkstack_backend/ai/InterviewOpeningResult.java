package com.talkstack.talkstack_backend.ai;

/**
 * Structured output for the start of an interview.
 */
public record InterviewOpeningResult(
        String greeting,
        String firstQuestion
) {
    public boolean isComplete() {
        return greeting != null && !greeting.isBlank() && firstQuestion != null && !firstQuestion.isBlank();
    }
}
