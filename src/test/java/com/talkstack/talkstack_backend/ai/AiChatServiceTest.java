package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.entity.enums.AiProvider;
import com.talkstack.talkstack_backend.exception.AiInvalidResponseException;
import com.talkstack.talkstack_backend.exception.AiUnavailableException;
import com.talkstack.talkstack_backend.support.FakeAiModelGateway;
import com.talkstack.talkstack_backend.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * The fallback chain, on the real chains from application.properties:
 * scoring = groq gpt-oss-120b -> groq qwen3.8-27b -> gemini gemini-3.5-flash,
 * conversation = groq gpt-oss-20b -> groq qwen3.8-27b@none -> gemini gemini-3.5-flash.
 */
class AiChatServiceTest extends IntegrationTestBase {

    private static final ConversationTurnResult VALID = new ConversationTurnResult("Nice! What else?", List.of());

    @Autowired
    private AiChatService aiChatService;

    private AiEntityReply<ConversationTurnResult> score() {
        return aiChatService.scoreForEntity("system", "user", ConversationTurnResult.class, ConversationTurnResult::isComplete);
    }

    @Test
    void firstModelAnswers() {
        ai.json(VALID);
        AiEntityReply<ConversationTurnResult> reply = score();
        assertThat(reply.value().reply()).isEqualTo("Nice! What else?");
        assertThat(reply.provider()).isEqualTo(AiProvider.GROQ);
        assertThat(reply.model()).isEqualTo("openai/gpt-oss-120b");
        assertThat(ai.callCount()).isEqualTo(1);
    }

    @Test
    void rateLimitFallsBackToSecondGroqModel() {
        ai.rateLimited().json(VALID);
        AiEntityReply<ConversationTurnResult> reply = score();
        assertThat(reply.model()).isEqualTo("qwen/qwen3.8-27b");
        assertThat(reply.provider()).isEqualTo(AiProvider.GROQ);
        assertThat(ai.calls()).extracting(c -> c.model().model()).containsExactly("openai/gpt-oss-120b", "qwen/qwen3.8-27b");
    }

    @Test
    void invalidJsonFallsBackToNextModel() {
        ai.text("this is not json").json(VALID);
        assertThat(score().model()).isEqualTo("qwen/qwen3.8-27b");
    }

    @Test
    void jsonWithMissingRequiredFieldsCountsAsInvalid() {
        ai.json(Map.of("reply", "   ", "corrections", List.of())).json(VALID);
        assertThat(score().model()).isEqualTo("qwen/qwen3.8-27b");
    }

    @Test
    void emptyReplyFallsBackToNextModel() {
        ai.text("   ").json(VALID);
        assertThat(score().model()).isEqualTo("qwen/qwen3.8-27b");
    }

    @Test
    void bothGroqModelsFailThenGeminiAnswers() {
        ai.rateLimited().error("timeout (simulated)").json(VALID);
        AiEntityReply<ConversationTurnResult> reply = score();
        assertThat(reply.provider()).isEqualTo(AiProvider.GEMINI);
        assertThat(reply.model()).isEqualTo("gemini-3.5-flash");
    }

    @Test
    void jsonInMarkdownFencesIsParsed() {
        ai.text("```json\n{\"reply\": \"Fenced reply?\", \"corrections\": []}\n```");
        assertThat(score().value().reply()).isEqualTo("Fenced reply?");
    }

    @Test
    void everyModelFailingIsUnavailable() {
        ai.rateLimited().rateLimited().error("quota exceeded (simulated)");
        assertThatThrownBy(this::score).isInstanceOf(AiUnavailableException.class);
        assertThat(ai.callCount()).isEqualTo(3);
    }

    @Test
    void anyUnusableAnswerMakesTheFailureInvalidResponse() {
        ai.text("{not json").rateLimited().rateLimited();
        assertThatThrownBy(this::score).isInstanceOf(AiInvalidResponseException.class);
    }

    @Test
    void scoringUsesTemperatureZeroOnEveryModel() {
        ai.rateLimited().json(VALID);
        score();
        assertThat(ai.calls()).extracting(FakeAiModelGateway.Call::temperature).containsExactly(0.0, 0.0);
    }

    @Test
    void conversationUsesTheFastChainAndDefaultTemperature() {
        ai.rateLimited().json(VALID);
        AiEntityReply<ConversationTurnResult> reply = aiChatService.conversationForEntity("system",
                List.of(new UserMessage("hello")), ConversationTurnResult.class, ConversationTurnResult::isComplete);
        assertThat(ai.calls().get(0).model().model()).isEqualTo("openai/gpt-oss-20b");
        assertThat(ai.calls().get(1).model().reasoningEffort()).isEqualTo("none");
        assertThat(reply.model()).isEqualTo("qwen/qwen3.8-27b");
        assertThat(ai.calls()).extracting(FakeAiModelGateway.Call::temperature).containsOnlyNulls();
    }

    @Test
    void systemPromptGetsTheJsonFormatInstructions() {
        ai.json(VALID);
        score();
        assertThat(ai.lastCall().systemPrompt()).startsWith("system").contains("\"reply\"").contains("JSON");
        assertThat(ai.lastCall().lastUserMessage()).isEqualTo("user");
    }

    @Test
    void generationUsesTheGenerationChain() {
        ai.json(VALID);
        AiEntityReply<ConversationTurnResult> reply = aiChatService.chatForEntity("system", "user",
                ConversationTurnResult.class, ConversationTurnResult::isComplete);
        assertThat(reply.model()).isEqualTo("openai/gpt-oss-120b");
        assertThat(ai.lastCall().temperature()).isNull();
    }

    @Test
    void chainEntriesAreParsed() {
        AiProperties properties = new AiProperties(
                Map.of("groq", new AiProperties.Provider("u", "k", Duration.ofSeconds(1), 0)), Map.of());
        AiModelRef ref = AiModelChains.parse("groq:qwen/qwen3.8-27b@none", properties);
        assertThat(ref.model()).isEqualTo("qwen/qwen3.8-27b");
        assertThat(ref.reasoningEffort()).isEqualTo("none");
        assertThat(ref.provider()).isEqualTo(AiProvider.GROQ);
        assertThat(AiModelChains.parse("groq:openai/gpt-oss-120b", properties).reasoningEffort()).isNull();
        assertThatThrownBy(() -> AiModelChains.parse("openai/gpt-oss-120b", properties)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> AiModelChains.parse("mistral:large", properties))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("unknown provider");
    }
}
