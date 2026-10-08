package com.talkstack.talkstack_backend.ai;

import java.util.List;

/**
 * Structured output for one conversation turn.
 */
public record ConversationTurnResult(
        String reply,
        List<AiMistake> corrections
) {
    public boolean isComplete() {
        return reply != null && !reply.isBlank();
    }
}
