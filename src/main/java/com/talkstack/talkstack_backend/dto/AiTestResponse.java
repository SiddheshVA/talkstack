package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.ai.AiProvider;

public record AiTestResponse(
        String reply,
        AiProvider provider
) {
}
