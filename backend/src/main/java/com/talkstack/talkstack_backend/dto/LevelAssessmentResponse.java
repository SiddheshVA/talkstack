package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.LevelAssessment;
import com.talkstack.talkstack_backend.entity.enums.AssessmentType;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import org.jspecify.annotations.Nullable;

import java.time.LocalDateTime;
import java.util.List;

public record LevelAssessmentResponse(
        Long id,
        CefrLevel level,
        AssessmentType type,
        @Nullable Double fluencyScore,
        @Nullable Double grammarScore,
        @Nullable Double vocabularyScore,
        @Nullable Double pronunciationScore,
        List<String> strengths,
        List<String> weaknesses,
        @Nullable String summary,
        LocalDateTime assessedAt
) {
    public static LevelAssessmentResponse from(LevelAssessment assessment) {
        return new LevelAssessmentResponse(
                assessment.getId(),
                assessment.getLevel(),
                assessment.getType(),
                assessment.getFluencyScore(),
                assessment.getGrammarScore(),
                assessment.getVocabularyScore(),
                assessment.getPronunciationScore(),
                nullToEmpty(assessment.getStrengths()),
                nullToEmpty(assessment.getWeaknesses()),
                assessment.getSummary(),
                assessment.getAssessedAt()
        );
    }

    // Assessments saved before these fields existed have nulls
    private static List<String> nullToEmpty(List<String> items) {
        return items == null ? List.of() : items;
    }
}
