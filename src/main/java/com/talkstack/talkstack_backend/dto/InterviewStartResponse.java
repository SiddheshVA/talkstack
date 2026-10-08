package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.enums.InterviewDifficulty;
import com.talkstack.talkstack_backend.entity.enums.InterviewMode;
import com.talkstack.talkstack_backend.entity.enums.RoundType;

public record InterviewStartResponse(
        Long sessionId,
        String role,
        RoundType roundType,
        InterviewDifficulty difficulty,
        InterviewMode mode,
        int questionCount,
        String greeting,
        String firstQuestion
) {
}
