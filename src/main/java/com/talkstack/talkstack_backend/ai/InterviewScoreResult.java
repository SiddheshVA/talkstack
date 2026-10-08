package com.talkstack.talkstack_backend.ai;

import java.util.List;

/**
 * Structured output for scoring a finished interview.
 */
public record InterviewScoreResult(
        Double contentScore,
        Double fluencyScore,
        Double grammarScore,
        Double vocabularyScore,
        String summary,
        List<String> strengths,
        List<String> weaknesses,
        List<String> improvementTips
) {
    public boolean isComplete() {
        return isScore(contentScore) && isScore(fluencyScore) && isScore(grammarScore) && isScore(vocabularyScore)
                && summary != null && !summary.isBlank()
                && improvementTips != null && !improvementTips.isEmpty();
    }

    private static boolean isScore(Double score) {
        return score != null && score >= 0 && score <= 100;
    }
}
