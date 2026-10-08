package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.entity.enums.AiProvider;
import com.talkstack.talkstack_backend.exception.AiInvalidResponseException;
import com.talkstack.talkstack_backend.exception.AiUnavailableException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.converter.BeanOutputConverter;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

import java.util.function.Predicate;

/**
 * Sends chat requests to Groq first and falls back to Gemini on any failure
 * (error response, 429 rate limit, timeout or empty reply).
 */
@Slf4j
@Service
public class AiChatService {

    private static final int MAX_JSON_ATTEMPTS = 2;

    // Lowest temperature, so the same answers get the same grade as far as the model allows
    private static final double SCORING_TEMPERATURE = 0.0;

    private final ChatClient groqChatClient;
    private final ChatClient geminiChatClient;

    public AiChatService(@Qualifier("groqChatClient") ChatClient groqChatClient,
                         @Qualifier("geminiChatClient") ChatClient geminiChatClient) {
        this.groqChatClient = groqChatClient;
        this.geminiChatClient = geminiChatClient;
    }

    /** Free-form chat with the provider's default temperature (for conversations). */
    public AiReply chat(String systemPrompt, String userMessage) {
        return chat(systemPrompt, userMessage, null);
    }

    /**
     * Structured JSON output for assessment and scoring calls. Uses temperature 0 on both
     * providers so grading is as consistent as possible.
     */
    public <T> AiEntityReply<T> scoreForEntity(String systemPrompt, String userMessage,
                                               Class<T> type, Predicate<T> isValid) {
        return entity(systemPrompt, userMessage, type, isValid, SCORING_TEMPERATURE);
    }

    /** Structured JSON output with the provider's default temperature (for generated content). */
    public <T> AiEntityReply<T> chatForEntity(String systemPrompt, String userMessage,
                                              Class<T> type, Predicate<T> isValid) {
        return entity(systemPrompt, userMessage, type, isValid, null);
    }

    /**
     * Asks for a JSON reply and maps it onto {@code type} using Spring AI structured output.
     * The whole request (with Groq -> Gemini fallback) is retried once if the reply cannot be
     * parsed or fails {@code isValid}.
     */
    private <T> AiEntityReply<T> entity(String systemPrompt, String userMessage,
                                        Class<T> type, Predicate<T> isValid, Double temperature) {
        BeanOutputConverter<T> converter = new BeanOutputConverter<>(type);
        String systemWithFormat = systemPrompt + "\n\n" + converter.getFormat();

        for (int attempt = 1; attempt <= MAX_JSON_ATTEMPTS; attempt++) {
            AiReply reply = chat(systemWithFormat, userMessage, temperature);
            try {
                T value = converter.convert(reply.text());
                if (value != null && isValid.test(value)) {
                    return new AiEntityReply<>(value, reply.provider());
                }
                log.warn("{} returned JSON with missing or invalid fields (attempt {}/{})",
                        reply.provider(), attempt, MAX_JSON_ATTEMPTS);
            } catch (RuntimeException e) {
                log.warn("Could not parse JSON from {} (attempt {}/{}): {}",
                        reply.provider(), attempt, MAX_JSON_ATTEMPTS, describe(e));
            }
        }
        throw new AiInvalidResponseException();
    }

    private AiReply chat(String systemPrompt, String userMessage, Double temperature) {
        try {
            return call(groqChatClient, AiProvider.GROQ, systemPrompt, userMessage, temperature);
        } catch (RuntimeException groqError) {
            log.warn("Groq failed, falling back to Gemini: {}", describe(groqError));
            try {
                return call(geminiChatClient, AiProvider.GEMINI, systemPrompt, userMessage, temperature);
            } catch (RuntimeException geminiError) {
                log.error("Gemini fallback also failed: {}", describe(geminiError));
                throw new AiUnavailableException();
            }
        }
    }

    // Messages are passed as objects so their text is never treated as a prompt template
    // (JSON schemas and user answers may contain curly braces).
    // A null temperature keeps the provider's default.
    private AiReply call(ChatClient client, AiProvider provider, String systemPrompt, String userMessage,
                         Double temperature) {
        long start = System.currentTimeMillis();
        ChatClient.ChatClientRequestSpec request = client.prompt()
                .messages(new SystemMessage(systemPrompt), new UserMessage(userMessage));
        if (temperature != null) {
            // Combined with the client's default options, so model and base URL are kept
            request = request.options(ChatOptions.builder().temperature(temperature));
        }
        String text = request.call().content();
        if (text == null || text.isBlank()) {
            throw new IllegalStateException(provider + " returned an empty reply");
        }
        log.info("AI reply from {} in {} ms{}", provider, System.currentTimeMillis() - start,
                temperature == null ? "" : " (temperature " + temperature + ")");
        return new AiReply(text.trim(), provider);
    }

    // Exception class and message only; provider SDK messages do not include the API key
    private String describe(Throwable e) {
        Throwable root = e;
        while (root.getCause() != null && root.getCause() != root) {
            root = root.getCause();
        }
        String description = e.getClass().getSimpleName() + ": " + e.getMessage();
        return root == e ? description : description + " (cause: " + root.getClass().getSimpleName() + ")";
    }
}
