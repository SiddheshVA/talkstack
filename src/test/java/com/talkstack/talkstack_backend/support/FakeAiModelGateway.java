package com.talkstack.talkstack_backend.support;

import com.talkstack.talkstack_backend.ai.AiModelGateway;
import com.talkstack.talkstack_backend.ai.AiModelRef;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.MessageType;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.function.Supplier;

/**
 * Scripted stand-in for real model calls in the "test" profile. Each AI call consumes the next scripted
 * step, whatever model it goes to, so a test can script "first model rate-limited, second model answers"
 * and the real AiChatService fallback, retry and parsing logic runs. Every call is recorded.
 * An unexpected call (empty script) fails the test.
 */
@Component
@Profile("test")
public class FakeAiModelGateway implements AiModelGateway {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    /** One recorded AI call. */
    public record Call(AiModelRef model, List<Message> messages, Double temperature) {
        public String systemPrompt() {
            return messages.getFirst().getText();
        }

        public String lastUserMessage() {
            return messages.reversed().stream()
                    .filter(m -> m.getMessageType() == MessageType.USER)
                    .findFirst().map(Message::getText).orElse(null);
        }
    }

    private final Deque<Supplier<String>> script = new ArrayDeque<>();
    private final List<Call> calls = new ArrayList<>();

    /** Next call returns this object as JSON (records and maps are fine). */
    public synchronized FakeAiModelGateway json(Object reply) {
        String text = JSON.writeValueAsString(reply);
        script.add(() -> text);
        return this;
    }

    /**
     * Next call runs {@code duringCall} (e.g. a concurrent DB change) and then returns this object as JSON.
     * Used to test what happens when state changes while the AI call is in flight.
     */
    public synchronized FakeAiModelGateway jsonWhile(Runnable duringCall, Object reply) {
        String text = JSON.writeValueAsString(reply);
        script.add(() -> {
            duringCall.run();
            return text;
        });
        return this;
    }

    /** Next call returns this exact text (e.g. invalid JSON). */
    public synchronized FakeAiModelGateway text(String reply) {
        script.add(() -> reply);
        return this;
    }

    /** Next call fails like a provider 429. */
    public synchronized FakeAiModelGateway rateLimited() {
        script.add(() -> {
            throw new SimulatedProviderException("429: Rate limit reached (simulated)");
        });
        return this;
    }

    /** Next call fails like a provider error or timeout. */
    public synchronized FakeAiModelGateway error(String message) {
        script.add(() -> {
            throw new SimulatedProviderException(message);
        });
        return this;
    }

    @Override
    public synchronized String call(AiModelRef model, List<Message> messages, Double temperature) {
        calls.add(new Call(model, List.copyOf(messages), temperature));
        Supplier<String> step = script.poll();
        if (step == null) {
            throw new AssertionError("Unexpected AI call #" + calls.size() + " to " + model.label()
                    + "; nothing scripted. Last user message: " + calls.getLast().lastUserMessage());
        }
        return step.get();
    }

    public synchronized List<Call> calls() {
        return List.copyOf(calls);
    }

    public synchronized int callCount() {
        return calls.size();
    }

    public synchronized Call lastCall() {
        return calls.getLast();
    }

    public synchronized int remainingSteps() {
        return script.size();
    }

    public synchronized void reset() {
        script.clear();
        calls.clear();
    }

    public static final class SimulatedProviderException extends RuntimeException {
        public SimulatedProviderException(String message) {
            super(message);
        }
    }
}
