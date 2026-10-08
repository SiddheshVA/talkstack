package com.talkstack.talkstack_backend.controller;

import com.talkstack.talkstack_backend.ai.AiMistake;
import com.talkstack.talkstack_backend.ai.InterviewOpeningResult;
import com.talkstack.talkstack_backend.ai.InterviewScoreResult;
import com.talkstack.talkstack_backend.ai.InterviewTurnResult;
import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.SessionMessage;
import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.entity.enums.MistakeType;
import com.talkstack.talkstack_backend.repository.PracticeSessionRepository;
import com.talkstack.talkstack_backend.repository.SessionMessageRepository;
import com.talkstack.talkstack_backend.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class InterviewIntegrationTest extends IntegrationTestBase {

    @Autowired
    private PracticeSessionRepository sessions;
    @Autowired
    private SessionMessageRepository messages;

    private static InterviewTurnResult turn(int score, String next, boolean followUp, AiMistake... corrections) {
        return new InterviewTurnResult(
                new InterviewTurnResult.Evaluation(score, "Content feedback " + score, "Communication feedback", "A strong answer would say X."),
                List.of(corrections), next, followUp, false);
    }

    private static final InterviewScoreResult SCORE = new InterviewScoreResult(62.0, 58.0, 55.0, 60.0,
            "You explained concepts well. Add concrete examples.", List.of("Clear"), List.of("Examples"),
            List.of("Tip one", "Tip two", "Tip three", "Tip four"));

    private static Map<String, Object> request(Map<String, Object> overrides) {
        Map<String, Object> body = new HashMap<>(Map.of("role", "Java Backend Developer", "roundType", "TECHNICAL",
                "difficulty", "JUNIOR", "mode", "PRACTICE", "questionCount", 3));
        body.putAll(overrides);
        return body;
    }

    private long start(TestUser user, Map<String, Object> overrides) throws Exception {
        ai.json(new InterviewOpeningResult("Welcome to the interview.", "What is a HashMap?"));
        JsonNode body = json(postJson("/api/interviews/start", user, request(overrides))
                .andExpect(status().isCreated()).andReturn());
        return body.get("sessionId").asLong();
    }

    private JsonNode answer(TestUser user, long id, String text) throws Exception {
        return json(postJson("/api/interviews/" + id + "/answers", user, Map.of("text", text))
                .andExpect(status().isOk()).andReturn());
    }

    @Test
    void startValidatesRoleLevelAndCount() throws Exception {
        postJson("/api/interviews/start", register(), request(Map.of())).andExpect(status().isConflict());
        TestUser user = registerWithLevel(CefrLevel.B1);
        postJson("/api/interviews/start", user, request(Map.of("role", "Astronaut")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.startsWith("Unknown role")));
        postJson("/api/interviews/start", user, request(Map.of("questionCount", 12)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.questionCount").exists());
        postJson("/api/interviews/start", user, request(Map.of("roundType", "LUNCH"))).andExpect(status().isBadRequest());
        assertThat(ai.callCount()).isZero();
    }

    @Test
    void startSavesGreetingAndFirstQuestionWithDefaults() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        Map<String, Object> body = request(Map.of("role", "full stack developer", "roundType", "PROJECT",
                "projectContext", "A food ordering app with React and Spring Boot."));
        body.remove("questionCount");
        ai.json(new InterviewOpeningResult("Welcome!", "What does your food ordering app do?"));
        JsonNode started = json(postJson("/api/interviews/start", user, body).andExpect(status().isCreated()).andReturn());

        assertThat(started.get("role").asString()).isEqualTo("Full Stack Developer");
        assertThat(started.get("questionCount").asInt()).isEqualTo(5);
        assertThat(started.get("firstQuestion").asString()).isEqualTo("What does your food ordering app do?");
        long id = started.get("sessionId").asLong();
        assertThat(messages.findBySessionIdOrderByIdAsc(id)).extracting(SessionMessage::getText)
                .containsExactly("Welcome!", "What does your food ordering app do?");
        String system = ai.lastCall().systemPrompt();
        assertThat(system).contains("<project>\nA food ordering app with React and Spring Boot.\n</project>")
                .contains("main question 1 of 5").contains("CEFR level B2"); // improved answers one level above B1
        assertThat(ai.lastCall().model().model()).isEqualTo("openai/gpt-oss-120b"); // interview chain
    }

    @Test
    void followUpsDoNotCountAndTheLastMainAnswerCompletesTheInterview() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        long id = start(user, Map.of());

        ai.json(turn(7, "What is a ConcurrentHashMap?", false));
        JsonNode a1 = answer(user, id, "A HashMap stores key-value pairs.");
        assertThat(a1.get("mainQuestionsAnswered").asInt()).isEqualTo(1);
        assertThat(a1.get("isFollowUp").asBoolean()).isFalse();

        ai.json(turn(4, "Can you be more specific about locking?", true));
        JsonNode a2 = answer(user, id, "It is for threads.");
        assertThat(a2.get("isFollowUp").asBoolean()).isTrue();
        assertThat(a2.get("mainQuestionsAnswered").asInt()).isEqualTo(2);

        ai.json(turn(7, "How does garbage collection work?", false));
        JsonNode a3 = answer(user, id, "It locks parts of the map, not the whole map.");
        assertThat(a3.get("mainQuestionsAnswered").asInt()).isEqualTo(2); // a follow-up answer does not count
        assertThat(ai.lastCall().systemPrompt()).contains("just answered a follow-up to main question 2 of 3");

        // The AI asks for another follow-up, but this was the last main question: the server completes it
        ai.json(turn(8, "Thank you, that is all for today.", true));
        JsonNode a4 = answer(user, id, "The JVM frees unreachable objects automatically.");
        assertThat(a4.get("interviewComplete").asBoolean()).isTrue();
        assertThat(a4.get("isFollowUp").asBoolean()).isFalse();
        assertThat(a4.get("mainQuestionsAnswered").asInt()).isEqualTo(3);
        assertThat(ai.lastCall().systemPrompt()).contains("the interview is complete");

        PracticeSession saved = sessions.findById(id).orElseThrow();
        assertThat(saved.getMainQuestionsAnswered()).isEqualTo(3);
        assertThat(saved.getUserMessageCount()).isEqualTo(4);
        SessionMessage closing = messages.findBySessionIdOrderByIdAsc(id).getLast();
        assertThat(closing.getSender()).isEqualTo(MessageSender.AI);
        assertThat(closing.getFollowUp()).isNull();

        int calls = ai.callCount();
        postJson("/api/interviews/" + id + "/answers", user, Map.of("text", "One more answer."))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.startsWith("All 3 questions have been answered")));
        assertThat(ai.callCount()).isEqualTo(calls);
    }

    @Test
    void atMostTwoFollowUpsInARow() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        long id = start(user, Map.of());
        ai.json(turn(3, "Follow-up one?", true)).json(turn(3, "Follow-up two?", true)).json(turn(3, "Follow-up three?", true));

        assertThat(answer(user, id, "Not sure.").get("isFollowUp").asBoolean()).isTrue();
        assertThat(answer(user, id, "Still not sure.").get("isFollowUp").asBoolean()).isTrue();
        JsonNode third = answer(user, id, "I really do not know.");
        assertThat(third.get("isFollowUp").asBoolean()).isFalse(); // forced to the next main question
        assertThat(third.get("mainQuestionsAnswered").asInt()).isEqualTo(1);
        assertThat(ai.lastCall().systemPrompt()).contains("Do not ask another follow-up: ask main question 2");
        assertThat(sessions.findById(id).orElseThrow().getFollowUpsInRow()).isZero();
    }

    @Test
    void practiceModeReturnsAndStoresTheEvaluation() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        long id = start(user, Map.of());
        ai.rateLimited().json(turn(2, "Next question?", false,
                new AiMistake(MistakeType.GRAMMAR, "HashMap are", "HashMap is", "Singular subject.")));
        JsonNode body = answer(user, id, "Um, HashMap are thread-safe.");

        assertThat(body.get("evaluation").get("contentScore").asInt()).isEqualTo(2);
        assertThat(body.get("evaluation").get("improvedAnswer").asString()).isEqualTo("A strong answer would say X.");
        assertThat(body.get("corrections").size()).isEqualTo(1);
        assertThat(body.get("fillerWords").get(0).asString()).isEqualTo("um");
        SessionMessage saved = messages.findBySessionIdAndSenderOrderByIdAsc(id, MessageSender.USER).getFirst();
        assertThat(saved.getContentScore()).isEqualTo(2);
        assertThat(saved.getEvaluationModel()).isEqualTo("qwen/qwen3.8-27b"); // the model that answered after the 429
    }

    @Test
    void mockModeHidesEvaluationsUntilTheEnd() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        long id = start(user, Map.of("mode", "MOCK", "roundType", "HR"));
        ai.json(turn(6, "Tell me about a conflict?", false, new AiMistake(MistakeType.GRAMMAR, "we was", "we were", "Plural.")));
        JsonNode body = answer(user, id, "Basically we was late, so I planned the work again.");
        assertThat(body.has("nextQuestion")).isTrue();
        assertThat(body.has("evaluation")).isFalse();
        assertThat(body.has("corrections")).isFalse();
        assertThat(body.has("fillerWords")).isFalse();

        JsonNode during = json(getJson("/api/interviews/" + id, user).andExpect(status().isOk()).andReturn());
        assertThat(during.has("answers")).isFalse();
        assertThat(during.has("corrections")).isFalse();
        assertThat(during.get("messages").size()).isEqualTo(4);

        ai.json(SCORE);
        JsonNode ended = json(postEmpty("/api/interviews/" + id + "/end", user).andExpect(status().isOk()).andReturn());
        assertThat(ended.get("answers").get(0).get("evaluation").get("contentScore").asInt()).isEqualTo(6);
        assertThat(ended.get("answers").get(0).get("question").asString()).isEqualTo("What is a HashMap?");
        assertThat(ended.get("corrections").size()).isEqualTo(1);

        JsonNode after = json(getJson("/api/interviews/" + id, user).andReturn());
        assertThat(after.get("answers").size()).isEqualTo(1);
    }

    @Test
    void endScoresTheInterviewAndUpdatesTheStreak() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        User entity = user.entity(userRepository);
        entity.setCurrentStreak(2);
        entity.setLastActiveDate(today().minusDays(1));
        userRepository.save(entity);
        long id = start(user, Map.of());
        ai.json(turn(7, "Next?", false));
        answer(user, id, "A HashMap stores key-value pairs.");

        ai.json(SCORE);
        postEmpty("/api/interviews/" + id + "/end", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.session.contentScore").value(62.0))
                .andExpect(jsonPath("$.session.improvementTips.length()").value(3)) // AI sent 4
                .andExpect(jsonPath("$.answers.length()").value(1))
                .andExpect(jsonPath("$.currentStreak").value(3));
        PracticeSession saved = sessions.findById(id).orElseThrow();
        assertThat(saved.getScoringModel()).isEqualTo("openai/gpt-oss-120b");
        assertThat(ai.lastCall().temperature()).isEqualTo(0.0);
        assertThat(ai.lastCall().lastUserMessage())
                .contains("Interviewer: What is a HashMap?").contains("Candidate: A HashMap stores key-value pairs.");
        postEmpty("/api/interviews/" + id + "/end", user).andExpect(status().isConflict());
    }

    @Test
    void endingWithoutAnswersClosesWithoutAnAiCall() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        long id = start(user, Map.of());
        int calls = ai.callCount();
        postEmpty("/api/interviews/" + id + "/end", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.session.ended").value(true))
                .andExpect(jsonPath("$.session.contentScore").isEmpty());
        assertThat(ai.callCount()).isEqualTo(calls);
    }

    @Test
    void answerSavedConcurrentlyMakesTheSecondOneConflict() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        long id = start(user, Map.of());
        // While the AI evaluates, another answer to question 1 is recorded
        ai.jsonWhile(() -> jdbc.update("update practice_sessions set main_questions_answered = 1, user_message_count = 1 where id = ?", id),
                turn(7, "Next?", false));
        postJson("/api/interviews/" + id + "/answers", user, Map.of("text", "My answer."))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Another answer was saved at the same time. Please reload the interview."));
        assertThat(messages.findBySessionIdAndSenderOrderByIdAsc(id, MessageSender.USER)).isEmpty();
    }

    @Test
    void interviewsArePrivateAndHistoryCanBeFiltered() throws Exception {
        TestUser owner = registerWithLevel(CefrLevel.B1);
        TestUser other = registerWithLevel(CefrLevel.B1);
        long technical = start(owner, Map.of());
        start(owner, Map.of("roundType", "HR", "role", "Data Engineer", "mode", "MOCK"));
        start(owner, Map.of("roundType", "HR", "role", "Frontend Developer"));

        postJson("/api/interviews/" + technical + "/answers", other, Map.of("text", "Not mine.")).andExpect(status().isNotFound());
        getJson("/api/interviews/" + technical, other).andExpect(status().isNotFound());

        getJson("/api/interviews", owner).andExpect(jsonPath("$.totalElements").value(3));
        getJson("/api/interviews?roundType=HR", owner).andExpect(jsonPath("$.totalElements").value(2));
        getJson("/api/interviews?role=java backend developer", owner)
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].sessionId").value(technical));
        getJson("/api/interviews?role=Data Engineer&roundType=HR", owner)
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].mode").value("MOCK"));
        getJson("/api/interviews?role=Astronaut", owner).andExpect(status().isBadRequest());
        getJson("/api/interviews", other).andExpect(jsonPath("$.totalElements").value(0));
    }
}
