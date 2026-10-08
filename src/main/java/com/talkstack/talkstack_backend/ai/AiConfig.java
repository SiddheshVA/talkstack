package com.talkstack.talkstack_backend.ai;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.StringUtils;

/**
 * Spring AI auto-configuration supports only one OpenAI-compatible provider, so a ChatClient is built
 * here for each provider, plus Groq clients tuned for conversation and interview turns.
 */
@Configuration
@EnableConfigurationProperties(AiProperties.class)
public class AiConfig {

    @Bean
    public ChatClient groqChatClient(AiProperties properties) {
        AiProperties.Provider groq = properties.groq();
        return ChatClient.create(chatModel(groq, groq.model(), null));
    }

    @Bean
    public ChatClient groqConversationChatClient(AiProperties properties) {
        return taskClient(properties.groq(), properties.groq().conversation());
    }

    @Bean
    public ChatClient groqInterviewChatClient(AiProperties properties) {
        return taskClient(properties.groq(), properties.groq().interview());
    }

    @Bean
    public ChatClient geminiChatClient(AiProperties properties) {
        AiProperties.Provider gemini = properties.gemini();
        return ChatClient.create(chatModel(gemini, gemini.model(), null));
    }

    private ChatClient taskClient(AiProperties.Provider provider, AiProperties.TaskModel task) {
        String model = task != null && StringUtils.hasText(task.model()) ? task.model() : provider.model();
        String reasoningEffort = task == null ? null : task.reasoningEffort();
        return ChatClient.create(chatModel(provider, model, reasoningEffort));
    }

    private OpenAiChatModel chatModel(AiProperties.Provider provider, String model, String reasoningEffort) {
        OpenAiChatOptions.Builder options = OpenAiChatOptions.builder()
                .baseUrl(provider.baseUrl())
                .apiKey(provider.apiKey())
                .model(model)
                .timeout(provider.timeout())
                .maxRetries(provider.maxRetries());
        if (StringUtils.hasText(reasoningEffort)) {
            options.reasoningEffort(reasoningEffort);
        }
        return OpenAiChatModel.builder()
                .options(options.build())
                .build();
    }
}
