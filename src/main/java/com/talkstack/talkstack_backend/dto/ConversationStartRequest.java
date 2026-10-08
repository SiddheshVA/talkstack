package com.talkstack.talkstack_backend.dto;

import jakarta.validation.constraints.Size;

// The whole body is optional; without a topic one is picked for the user's level
public record ConversationStartRequest(
        @Size(max = 100, message = "Topic must be at most 100 characters")
        String topic
) {
}
