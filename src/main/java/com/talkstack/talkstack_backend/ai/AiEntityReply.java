package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.entity.enums.AiProvider;

public record AiEntityReply<T>(
        T value,
        AiProvider provider
) {
}
