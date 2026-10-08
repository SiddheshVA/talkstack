package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.entity.enums.AiProvider;

/**
 * A structured reply and the model that produced it.
 */
public record AiEntityReply<T>(
        T value,
        AiProvider provider,
        String model
) {
}
