package com.talkstack.talkstack_backend.ai;

import java.util.List;

/**
 * Structured output for scoring a finished conversation.
 */
public record ConversationScoreResult(
        Double fluencyScore,
        Double grammarScore,
        Double vocabularyScore,
        String summary,
        List<String> strengths,
        List<String> weaknesses
) {
    public boolean isComplete() {
        return isScore(fluencyScore) && isScore(grammarScore) && isScore(vocabularyScore)
                && summary != null && !summary.isBlank();
    }

    private static boolean isScore(Double score) {
        return score != null && score >= 0 && score <= 100;
    }
}
