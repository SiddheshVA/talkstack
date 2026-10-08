package com.talkstack.talkstack_backend.ai;

import java.util.List;

/**
 * Structured output for checking a sentence the user wrote with a daily word.
 */
public record SentenceCheckResult(
        Boolean wordUsedCorrectly,
        Boolean grammarCorrect,
        String feedback,
        String correctedSentence,
        List<AiMistake> mistakes
) {
    public boolean isComplete() {
        return wordUsedCorrectly != null && grammarCorrect != null
                && feedback != null && !feedback.isBlank();
    }

    public boolean isCorrect() {
        return Boolean.TRUE.equals(wordUsedCorrectly) && Boolean.TRUE.equals(grammarCorrect);
    }
}
