package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.exception.AiInvalidResponseException;
import com.talkstack.talkstack_backend.exception.AiUnavailableException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.SystemMessage;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.ai.converter.BeanOutputConverter;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.function.Function;
import java.util.function.Predicate;

/**
 * Runs AI calls along the model chain configured for each task (talkstack.ai.chains.*): the first model
 * is tried first, and any failure (error, 429 rate limit, timeout, empty reply or invalid JSON) moves on
 * to the next model. Logs which model answered.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AiChatService {

    // Lowest temperature, so the same answers get the same grade as far as the model allows
    private static final double SCORING_TEMPERATURE = 0.0;

    private final AiModelGateway gateway;
    private final AiModelChains chains;

    /** Free-form text on the generation chain, default temperature. */
    public AiReply chat(String systemPrompt, String userMessage) {
        return run(AiTask.GENERATION, systemPrompt, List.of(new UserMessage(userMessage)), null, text -> text);
    }

    /** Structured JSON output for assessment and scoring: the scoring chain at temperature 0. */
    public <T> AiEntityReply<T> scoreForEntity(String systemPrompt, String userMessage,
                                               Class<T> type, Predicate<T> isValid) {
        return entity(AiTask.SCORING, systemPrompt, List.of(new UserMessage(userMessage)), type, isValid, SCORING_TEMPERATURE);
    }

    /** Structured JSON output for generated content (e.g. daily words): the generation chain. */
    public <T> AiEntityReply<T> chatForEntity(String systemPrompt, String userMessage,
                                              Class<T> type, Predicate<T> isValid) {
        return entity(AiTask.GENERATION, systemPrompt, List.of(new UserMessage(userMessage)), type, isValid, null);
    }

    /**
     * Structured JSON output for a conversation turn on the fast conversation chain. {@code conversation}
     * holds the previous user/assistant messages, ending with the latest user message.
     */
    public <T> AiEntityReply<T> conversationForEntity(String systemPrompt, List<Message> conversation,
                                                      Class<T> type, Predicate<T> isValid) {
        return entity(AiTask.CONVERSATION, systemPrompt, conversation, type, isValid, null);
    }

    /** Structured JSON output for an interview turn on the interview chain (strong models). */
    public <T> AiEntityReply<T> interviewForEntity(String systemPrompt, List<Message> conversation,
                                                   Class<T> type, Predicate<T> isValid) {
        return entity(AiTask.INTERVIEW, systemPrompt, conversation, type, isValid, null);
    }

    private <T> AiEntityReply<T> entity(AiTask task, String systemPrompt, List<Message> conversation,
                                        Class<T> type, Predicate<T> isValid, Double temperature) {
        BeanOutputConverter<T> converter = new BeanOutputConverter<>(type);
        AiReply reply = run(task, systemPrompt + "\n\n" + converter.getFormat(), conversation, temperature, text -> {
            T value = converter.convert(text);
            if (value == null || !isValid.test(value)) {
                throw new InvalidReplyException("JSON with missing or invalid fields");
            }
            return value;
        });
        @SuppressWarnings("unchecked")
        T value = (T) reply.value();
        return new AiEntityReply<>(value, reply.provider(), reply.model());
    }

    /**
     * Tries each model of the task's chain in order until one returns a reply that {@code parse} accepts.
     * Throws AiInvalidResponseException if at least one model answered but no answer was usable, and
     * AiUnavailableException if every model failed to answer.
     */
    private AiReply run(AiTask task, String systemPrompt, List<Message> conversation, Double temperature,
                        Function<String, Object> parse) {
        List<Message> messages = new ArrayList<>(conversation.size() + 1);
        messages.add(new SystemMessage(systemPrompt));
        messages.addAll(conversation);

        boolean anyInvalidReply = false;
        for (AiModelRef model : chains.forTask(task)) {
            long start = System.currentTimeMillis();
            String text;
            try {
                text = gateway.call(model, messages, temperature);
            } catch (RuntimeException e) {
                log.warn("{} {} failed after {} ms, trying the next model: {}", task, model.label(),
                        System.currentTimeMillis() - start, describe(e));
                continue;
            }
            if (text == null || text.isBlank()) {
                log.warn("{} {} returned an empty reply, trying the next model", task, model.label());
                continue;
            }
            try {
                Object value = parse.apply(text.trim());
                log.info("AI reply from {} in {} ms ({}{})", model.label(), System.currentTimeMillis() - start, task,
                        temperature == null ? "" : ", temperature " + temperature);
                return new AiReply(text.trim(), model.provider(), model.model(), value);
            } catch (RuntimeException e) {
                anyInvalidReply = true;
                log.warn("{} {} returned an unusable reply, trying the next model: {}", task, model.label(), describe(e));
            }
        }
        log.error("{}: every model in the chain failed", task);
        throw anyInvalidReply ? new AiInvalidResponseException() : new AiUnavailableException();
    }

    // Exception class and message only; provider SDK messages do not include the API key
    private static String describe(Throwable e) {
        Throwable root = e;
        while (root.getCause() != null && root.getCause() != root) {
            root = root.getCause();
        }
        String description = e.getClass().getSimpleName() + ": " + e.getMessage();
        return root == e ? description : description + " (cause: " + root.getClass().getSimpleName() + ")";
    }

    private static final class InvalidReplyException extends RuntimeException {
        InvalidReplyException(String message) {
            super(message);
        }
    }
}
