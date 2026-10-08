package com.talkstack.talkstack_backend.dto;

public record ConversationEndResponse(
        ConversationSummaryResponse session,
        int currentStreak
) {
}
