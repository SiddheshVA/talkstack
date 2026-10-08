package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.entity.enums.AiProvider;

public record AiReply(
        String text,
        AiProvider provider
) {
}
