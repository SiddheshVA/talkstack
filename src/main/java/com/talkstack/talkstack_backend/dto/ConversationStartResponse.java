package com.talkstack.talkstack_backend.dto;

public record ConversationStartResponse(
        Long sessionId,
        String topic,
        String openingMessage
) {
}
