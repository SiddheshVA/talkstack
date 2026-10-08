package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.enums.DailyWordStatus;

public record WordPracticeResponse(
        boolean correct,
        String feedback,
        String correctedSentence,
        DailyWordStatus status
) {
}
