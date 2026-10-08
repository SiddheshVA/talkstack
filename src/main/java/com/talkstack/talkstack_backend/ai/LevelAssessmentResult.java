package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.MistakeType;

import java.util.List;

/**
 * Structured output returned by the AI for a level test. Field names form the JSON schema
 * sent to the model, so keep them descriptive.
 */
public record LevelAssessmentResult(
        CefrLevel level,
        Double fluencyScore,
        Double grammarScore,
        Double vocabularyScore,
        Double pronunciationScore,
        List<String> strengths,
        List<String> weaknesses,
        String summary,
        List<AssessedMistake> mistakes
) {
    public record AssessedMistake(
            MistakeType type,
            String originalText,
            String correctedText,
            String explanation
    ) {
    }

    public boolean isComplete() {
        return level != null
                && isScore(fluencyScore) && isScore(grammarScore) && isScore(vocabularyScore)
                && summary != null && !summary.isBlank();
    }

    private static boolean isScore(Double score) {
        return score != null && score >= 0 && score <= 100;
    }
}
