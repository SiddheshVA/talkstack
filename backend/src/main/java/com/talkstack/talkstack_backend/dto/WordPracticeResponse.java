package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.enums.DailyWordStatus;
import org.jspecify.annotations.Nullable;

public record WordPracticeResponse(
        boolean correct,
        String feedback,
        @Nullable String correctedSentence,
        DailyWordStatus status
) {
}
