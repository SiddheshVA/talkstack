package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.LevelAssessment;
import com.talkstack.talkstack_backend.entity.enums.AssessmentType;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;

import java.time.LocalDateTime;

public record LevelAssessmentResponse(
        Long id,
        CefrLevel level,
        AssessmentType type,
        Double fluencyScore,
        Double grammarScore,
        Double vocabularyScore,
        Double pronunciationScore,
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
                assessment.getAssessedAt()
        );
    }
}
