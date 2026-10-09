package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.ai.AiMistake;
import com.talkstack.talkstack_backend.entity.Mistake;
import com.talkstack.talkstack_backend.entity.enums.MistakeType;
import org.jspecify.annotations.Nullable;

public record CorrectionItem(
        MistakeType type,
        String originalText,
        String correctedText,
        @Nullable String explanation
) {
    public static CorrectionItem from(Mistake mistake) {
        return new CorrectionItem(mistake.getType(), mistake.getOriginalText(), mistake.getCorrectedText(), mistake.getExplanation());
    }

    public static CorrectionItem from(AiMistake mistake) {
        return new CorrectionItem(mistake.type(), mistake.originalText(), mistake.correctedText(), mistake.explanation());
    }
}
