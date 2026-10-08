package com.talkstack.talkstack_backend.ai;

import org.springframework.ai.chat.messages.Message;

import java.util.List;

/**
 * Sends one request to one model. AiChatService builds fallback chains on top of this; tests replace it
 * with a scripted fake so the chain, retry and parsing logic runs without real API calls.
 */
public interface AiModelGateway {

    /**
     * @param messages    system message first, then the conversation
     * @param temperature null keeps the provider default
     * @return the reply text (may be blank; the caller treats that as a failure)
     * @throws RuntimeException on any provider error, including rate limits and timeouts
     */
    String call(AiModelRef model, List<Message> messages, Double temperature);
}
