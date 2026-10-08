package com.talkstack.talkstack_backend.ai;

import java.util.List;

/**
 * Structured output for checking a sentence the user wrote with a daily word.
 * Whether the sentence is correct is derived from {@code issues} on the server, so it can never
 * contradict the AI's own list of problems.
 */
public record SentenceCheckResult(
        List<AiMistake> issues,
        String feedback,
        String correctedSentence
) {
    public boolean isComplete() {
        return issues != null && feedback != null && !feedback.isBlank();
    }

    public boolean isCorrect() {
        return issues.isEmpty();
    }
}
