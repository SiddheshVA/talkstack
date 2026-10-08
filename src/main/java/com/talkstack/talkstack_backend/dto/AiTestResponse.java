package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.enums.AiProvider;

public record AiTestResponse(
        String reply,
        AiProvider provider,
        String model
) {
}
