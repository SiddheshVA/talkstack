package com.talkstack.talkstack_backend.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.util.List;
import java.util.Map;

/**
 * @param providers OpenAI-compatible providers by key (e.g. groq, gemini)
 * @param chains    ordered model chain per task (scoring, generation, conversation, interview), each entry
 *                  {@code provider:model} or {@code provider:model@reasoningEffort}
 */
@ConfigurationProperties(prefix = "talkstack.ai")
public record AiProperties(
        Map<String, Provider> providers,
        Map<String, List<String>> chains
) {
    public record Provider(
            String baseUrl,
            String apiKey,
            Duration timeout,
            int maxRetries
    ) {
    }
}
