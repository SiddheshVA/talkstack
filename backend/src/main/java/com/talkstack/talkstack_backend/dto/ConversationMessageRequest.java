package com.talkstack.talkstack_backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ConversationMessageRequest(
        @NotBlank(message = "Text is required")
        @Size(max = 1000, message = "Text must be at most 1000 characters")
        String text,

        // Only sent for voice input; used for words per minute
        @Min(value = 1, message = "speakingSeconds must be between 1 and 600")
        @Max(value = 600, message = "speakingSeconds must be between 1 and 600")
        Integer speakingSeconds
) {
}
