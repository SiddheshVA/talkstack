package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.enums.AssessmentType;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.MistakeType;
import org.jspecify.annotations.Nullable;

import java.util.List;

public record LevelTestResultResponse(
        Long assessmentId,
        CefrLevel level,
        AssessmentType type,
        Scores scores,
        List<String> strengths,
        List<String> weaknesses,
        String summary,
        List<MistakeItem> mistakes
) {
    // pronunciation is always null for text answers
    public record Scores(
            Double fluency,
            Double grammar,
            Double vocabulary,
            @Nullable Double pronunciation
    ) {
    }

    public record MistakeItem(
            MistakeType type,
            String originalText,
            String correctedText,
            @Nullable String explanation
    ) {
    }
}
