package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.exception.AiUnavailableException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

/**
 * Sends chat requests to Groq first and falls back to Gemini on any failure
 * (error response, 429 rate limit, timeout or empty reply).
 */
@Slf4j
@Service
public class AiChatService {

    private final ChatClient groqChatClient;
    private final ChatClient geminiChatClient;

    public AiChatService(@Qualifier("groqChatClient") ChatClient groqChatClient,
                         @Qualifier("geminiChatClient") ChatClient geminiChatClient) {
        this.groqChatClient = groqChatClient;
        this.geminiChatClient = geminiChatClient;
    }

    public AiReply chat(String systemPrompt, String userMessage) {
        try {
            return call(groqChatClient, AiProvider.GROQ, systemPrompt, userMessage);
        } catch (RuntimeException groqError) {
            log.warn("Groq failed, falling back to Gemini: {}", describe(groqError));
            try {
                return call(geminiChatClient, AiProvider.GEMINI, systemPrompt, userMessage);
            } catch (RuntimeException geminiError) {
                log.error("Gemini fallback also failed: {}", describe(geminiError));
                throw new AiUnavailableException();
            }
        }
    }

    private AiReply call(ChatClient client, AiProvider provider, String systemPrompt, String userMessage) {
        long start = System.currentTimeMillis();
        String text = client.prompt()
                .system(systemPrompt)
                .user(userMessage)
                .call()
                .content();
        if (text == null || text.isBlank()) {
            throw new IllegalStateException(provider + " returned an empty reply");
        }
        log.info("AI reply from {} in {} ms", provider, System.currentTimeMillis() - start);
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
