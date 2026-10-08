package com.talkstack.talkstack_backend.ai;

public record AiEntityReply<T>(
        T value,
        AiProvider provider
) {
}
