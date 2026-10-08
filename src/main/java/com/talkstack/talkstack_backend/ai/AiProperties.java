package com.talkstack.talkstack_backend.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "talkstack.ai")
public record AiProperties(
        Provider groq,
        Provider gemini
) {
    public record Provider(
            String baseUrl,
            String apiKey,
            String model,
            Duration timeout,
            int maxRetries
    ) {
    }
}
