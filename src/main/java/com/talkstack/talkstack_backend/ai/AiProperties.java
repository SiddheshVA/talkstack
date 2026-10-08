package com.talkstack.talkstack_backend.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "talkstack.ai")
public record AiProperties(
        Provider groq,
        Provider gemini
) {
    /**
     * @param model        strong model used for assessment, scoring and generation
     * @param conversation optional model settings for conversation turns (fast)
     * @param interview    optional model settings for interview turns (stronger technical judgement)
     */
    public record Provider(
            String baseUrl,
            String apiKey,
            String model,
            Duration timeout,
            int maxRetries,
            TaskModel conversation,
            TaskModel interview
    ) {
    }

    /**
     * @param model           model for this task; blank uses the provider's main model
     * @param reasoningEffort low / medium / high; blank uses the provider default
     */
    public record TaskModel(
            String model,
            String reasoningEffort
    ) {
    }
}
