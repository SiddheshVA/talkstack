package com.talkstack.talkstack_backend.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "talkstack.ai")
public record AiProperties(
        Provider groq,
        Provider gemini
) {
    /**
     * @param model                        strong model used for assessment, scoring and generation
     * @param conversationModel            faster model for conversation turns (optional, defaults to model)
     * @param conversationReasoningEffort  reasoning effort for the conversation model (optional, provider default if blank)
     */
    public record Provider(
            String baseUrl,
            String apiKey,
            String model,
            String conversationModel,
            String conversationReasoningEffort,
            Duration timeout,
            int maxRetries
    ) {
    }
}
