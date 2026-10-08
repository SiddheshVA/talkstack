package com.talkstack.talkstack_backend.ai;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Spring AI auto-configuration supports only one OpenAI-compatible provider,
 * so a ChatClient is built here for each provider.
 */
@Configuration
@EnableConfigurationProperties(AiProperties.class)
public class AiConfig {

    @Bean
    public ChatClient groqChatClient(AiProperties properties) {
        return ChatClient.create(chatModel(properties.groq()));
    }

    @Bean
    public ChatClient geminiChatClient(AiProperties properties) {
        return ChatClient.create(chatModel(properties.gemini()));
    }

    private OpenAiChatModel chatModel(AiProperties.Provider provider) {
        OpenAiChatOptions options = OpenAiChatOptions.builder()
                .baseUrl(provider.baseUrl())
                .apiKey(provider.apiKey())
                .model(provider.model())
                .timeout(provider.timeout())
                .maxRetries(provider.maxRetries())
                .build();
        return OpenAiChatModel.builder()
                .options(options)
                .build();
    }
}
