package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.entity.enums.MistakeType;

/**
 * A language mistake reported by the AI in structured output.
 */
public record AiMistake(
        MistakeType type,
        String originalText,
        String correctedText,
        String explanation
) {
    public boolean isComplete() {
        return type != null
                && originalText != null && !originalText.isBlank()
                && correctedText != null && !correctedText.isBlank();
    }
}
