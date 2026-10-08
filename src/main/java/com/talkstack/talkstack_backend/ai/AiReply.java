package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.entity.enums.AiProvider;

/**
 * A reply and the model that produced it.
 *
 * @param value the parsed value for structured calls; for plain text the text itself
 */
public record AiReply(
        String text,
        AiProvider provider,
        String model,
        Object value
) {
}
