package com.talkstack.talkstack_backend.ai;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Real model calls through Spring AI's OpenAI-compatible client (openai-java SDK). One client per chain
 * entry, created on first use. Not loaded in the "test" profile, which uses a scripted fake instead.
 */
@Component
@Profile("!test")
public class SpringAiModelGateway implements AiModelGateway {

    private final AiProperties properties;
    private final Map<AiModelRef, ChatClient> clients = new ConcurrentHashMap<>();

    public SpringAiModelGateway(AiProperties properties) {
        this.properties = properties;
    }

    @Override
    public String call(AiModelRef model, List<Message> messages, Double temperature) {
        // Messages are passed as objects so their text is never treated as a prompt template
        ChatClient.ChatClientRequestSpec request = clients.computeIfAbsent(model, this::createClient)
                .prompt()
                .messages(messages);
        if (temperature != null) {
            // Combined with the client's default options, so model and base URL are kept
            request = request.options(ChatOptions.builder().temperature(temperature));
        }
        return request.call().content();
    }

    private ChatClient createClient(AiModelRef model) {
        AiProperties.Provider provider = properties.providers().get(model.providerKey());
        OpenAiChatOptions.Builder options = OpenAiChatOptions.builder()
                .baseUrl(provider.baseUrl())
                .apiKey(provider.apiKey())
                .model(model.model())
                .timeout(provider.timeout())
                .maxRetries(provider.maxRetries());
        if (model.reasoningEffort() != null) {
            options.reasoningEffort(model.reasoningEffort());
        }
        return ChatClient.create(OpenAiChatModel.builder().options(options.build()).build());
    }
}
