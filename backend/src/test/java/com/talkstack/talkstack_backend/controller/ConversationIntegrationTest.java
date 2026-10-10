package com.talkstack.talkstack_backend.controller;

import com.talkstack.talkstack_backend.ai.AiMistake;
import com.talkstack.talkstack_backend.ai.ConversationScoreResult;
import com.talkstack.talkstack_backend.ai.ConversationTurnResult;
import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.UserDailyWord;
import com.talkstack.talkstack_backend.entity.Word;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.DailyWordStatus;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.entity.enums.MistakeType;
import com.talkstack.talkstack_backend.entity.enums.WordCategory;
import com.talkstack.talkstack_backend.repository.MistakeRepository;
import com.talkstack.talkstack_backend.repository.PracticeSessionRepository;
import com.talkstack.talkstack_backend.repository.SessionMessageRepository;
import com.talkstack.talkstack_backend.repository.UserDailyWordRepository;
import com.talkstack.talkstack_backend.repository.WordRepository;
import com.talkstack.talkstack_backend.service.ConversationTopics;
import com.talkstack.talkstack_backend.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.messages.MessageType;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ConversationIntegrationTest extends IntegrationTestBase {

    @Autowired
    private PracticeSessionRepository sessions;
    @Autowired
    private SessionMessageRepository messages;
    @Autowired
    private MistakeRepository mistakes;
    @Autowired
    private WordRepository words;
    @Autowired
    private UserDailyWordRepository dailyWords;

    private static ConversationTurnResult reply(String text, AiMistake... corrections) {
        return new ConversationTurnResult(text, List.of(corrections));
    }

    private static final ConversationScoreResult SCORE = new ConversationScoreResult(45.0, 40.0, 50.0,
            "You communicate clearly. Practise past tenses.", List.of("Clear ideas"), List.of("Past tense"));

    private long start(TestUser user, Object body) throws Exception {
        ai.json(reply("Hi! Tell me about a hard bug you fixed?"));
        JsonNode started = json((body == null ? postEmpty("/api/conversations/start", user) : postJson("/api/conversations/start", user, body))
                .andExpect(status().isCreated()).andReturn());
        return started.get("sessionId").asLong();
    }

    private UserDailyWord dailyWord(TestUser user, String text, DailyWordStatus status) {
        Word word = words.save(Word.builder().word(text).meaning("m").exampleSentence("e").level(CefrLevel.B1)
                .category(WordCategory.TECH).build());
        return dailyWords.save(UserDailyWord.builder().user(user.entity(userRepository)).word(word)
                .assignedDate(today()).status(status).build());
    }

    @Test
    void topicsAreListedForALevelOrTheUsersOwnLevel() throws Exception {
        TestUser c1 = registerWithLevel(CefrLevel.C1);
        getJson("/api/conversations/topics?level=A2", c1)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.level").value("A2"))
                .andExpect(jsonPath("$.topics.length()").value(ConversationTopics.forLevel(CefrLevel.A2).size()))
                .andExpect(jsonPath("$.topics[0]").value(ConversationTopics.forLevel(CefrLevel.A2).get(0)));
        // Without a level: the user's own
        getJson("/api/conversations/topics", c1)
                .andExpect(jsonPath("$.level").value("C1"))
                .andExpect(jsonPath("$.topics[0]").value(ConversationTopics.forLevel(CefrLevel.C1).get(0)));
        // Before the first level test: intermediate topics
        getJson("/api/conversations/topics", register()).andExpect(jsonPath("$.level").value("B1"));
        getJson("/api/conversations/topics?level=Z9", c1).andExpect(status().isBadRequest());
        getJson("/api/conversations/topics", null).andExpect(status().isUnauthorized());
        assertThat(ai.callCount()).isZero();
    }

    @Test
    void startNeedsALevelAndPicksATopicWhenNoneIsGiven() throws Exception {
        postEmpty("/api/conversations/start", register()).andExpect(status().isConflict());
        assertThat(ai.callCount()).isZero();

        TestUser user = registerWithLevel(CefrLevel.B1);
        ai.json(reply("Hello! What do you think?"));
        JsonNode body = json(postEmpty("/api/conversations/start", user).andExpect(status().isCreated()).andReturn());
        assertThat(ConversationTopics.forLevel(CefrLevel.B1)).contains(body.get("topic").asString());
        assertThat(body.get("openingMessage").asString()).isEqualTo("Hello! What do you think?");
        assertThat(ai.lastCall().model().model()).isEqualTo("openai/gpt-oss-20b");

        ai.json(reply("Let's talk about debugging?"));
        postJson("/api/conversations/start", user, Map.of("topic", "Debugging \"production\"\nissues"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.topic").value("Debugging production issues")); // cleaned for the prompt
    }

    @Test
    void failedOpeningCallLeavesNoEmptySession() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        ai.rateLimited().rateLimited().rateLimited();
        postEmpty("/api/conversations/start", user).andExpect(status().isServiceUnavailable());
        assertThat(sessions.count()).isZero();
    }

    @Test
    void turnSavesMessagesCorrectionsFillersAndDailyWordUsage() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        UserDailyWord learned = dailyWord(user, "trade-off", DailyWordStatus.LEARNED);
        UserDailyWord pending = dailyWord(user, "refactor", DailyWordStatus.PENDING);
        long id = start(user, Map.of("topic", "Debugging"));

        String text = "Um, basically we refactored it, I like Java and there is a trade off with caching.";
        ai.json(reply("Interesting! Why a trade-off?",
                new AiMistake(MistakeType.GRAMMAR, "there is a trade off", "there was a trade-off", "Past tense.")));
        postJson("/api/conversations/" + id + "/messages", user, Map.of("text", text))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reply").value("Interesting! Why a trade-off?"))
                .andExpect(jsonPath("$.corrections.length()").value(1))
                .andExpect(jsonPath("$.fillerWords.length()").value(2))
                .andExpect(jsonPath("$.fillerWords[0]").value("um"))
                .andExpect(jsonPath("$.fillerWords[1]").value("basically"))
                .andExpect(jsonPath("$.dailyWordsUsed.length()").value(2))
                .andExpect(jsonPath("$.userMessagesLeft").value(29));

        assertThat(messages.findBySessionIdOrderByIdAsc(id)).extracting(m -> m.getSender())
                .containsExactly(MessageSender.AI, MessageSender.USER, MessageSender.AI);
        // Filler words are stored on the user message
        var saved = messages.findBySessionIdAndSenderOrderByIdAsc(id, MessageSender.USER).getFirst();
        assertThat(saved.getFillerWordCount()).isEqualTo(2);
        assertThat(saved.getFillerWords()).containsExactly("um", "basically");
        assertThat(messages.findBySessionIdOrderByIdAsc(id).getFirst().getFillerWordCount()).isNull(); // AI message
        assertThat(mistakes.findBySessionIdOrderByIdAsc(id)).hasSize(1);
        // Only a LEARNED word used later counts
        assertThat(dailyWords.findById(learned.getId()).orElseThrow().getTimesUsedLater()).isEqualTo(1);
        assertThat(dailyWords.findById(pending.getId()).orElseThrow().getTimesUsedLater()).isZero();
        assertThat(sessions.findById(id).orElseThrow().getUserMessageCount()).isEqualTo(1);
        // Today's words are offered to the AI
        assertThat(ai.lastCall().systemPrompt()).contains("\"trade-off\"").contains("\"refactor\"");
    }

    @Test
    void historyIsSentToTheAiInOrder() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B2);
        long id = start(user, Map.of("topic", "Teams"));
        ai.json(reply("Nice. And then?")).json(reply("Great. Anything else?"));
        postJson("/api/conversations/" + id + "/messages", user, Map.of("text", "First message from me."));
        postJson("/api/conversations/" + id + "/messages", user, Map.of("text", "Second message from me."));

        var sent = ai.lastCall().messages();
        assertThat(sent.getFirst().getMessageType()).isEqualTo(MessageType.SYSTEM);
        assertThat(sent.subList(1, sent.size())).extracting(m -> m.getText()).containsExactly(
                "Hi! Tell me about a hard bug you fixed?", "First message from me.", "Nice. And then?", "Second message from me.");
    }

    @Test
    void overlappingCorrectionsKeepTheSmallestPhrase() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        long id = start(user, null);
        String text = "Yesterday I have fixed a bug, it take me three hours.";
        ai.json(reply("Well done! How?",
                new AiMistake(MistakeType.GRAMMAR, "Yesterday I have fixed a bug, it take me three hours.", "Yesterday I fixed a bug; it took me three hours.", "Tenses."),
                new AiMistake(MistakeType.GRAMMAR, "I have fixed", "I fixed", "Past simple with yesterday."),
                new AiMistake(MistakeType.GRAMMAR, "it take", "it took", "Past tense.")));
        postJson("/api/conversations/" + id + "/messages", user, Map.of("text", text))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.corrections.length()").value(2))
                .andExpect(jsonPath("$.corrections[0].originalText").value("I have fixed"))
                .andExpect(jsonPath("$.corrections[1].originalText").value("it take"));
    }

    @Test
    void endScoresTheSessionAndUpdatesTheStreak() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        User entity = user.entity(userRepository);
        entity.setCurrentStreak(4);
        entity.setLastActiveDate(today().minusDays(1));
        userRepository.save(entity);

        long id = start(user, null);
        ai.json(reply("Ok?")).json(reply("Sure?"));
        postJson("/api/conversations/" + id + "/messages", user, Map.of("text", "Um I think meetings are too long.", "speakingSeconds", 6));
        postJson("/api/conversations/" + id + "/messages", user, Map.of("text", "We should have an agenda."));

        ai.rateLimited().json(SCORE);
        postEmpty("/api/conversations/" + id + "/end", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.session.ended").value(true))
                .andExpect(jsonPath("$.session.fluencyScore").value(45.0))
                .andExpect(jsonPath("$.session.userMessageCount").value(2))
                .andExpect(jsonPath("$.session.fillerWordCount").value(1))
                .andExpect(jsonPath("$.session.wordsPerMinute").value(70.0)) // 7 words in 6 s, voice turn only
                .andExpect(jsonPath("$.currentStreak").value(5));

        PracticeSession saved = sessions.findById(id).orElseThrow();
        assertThat(saved.getScoringModel()).isEqualTo("qwen/qwen3.8-27b");
        assertThat(saved.getStrengths()).containsExactly("Clear ideas");
        assertThat(ai.lastCall().temperature()).isEqualTo(0.0);
        assertThat(ai.lastCall().lastUserMessage()).contains("1. Um I think meetings are too long.").doesNotContain("Ok?");

        // Ended: no more messages, no second end, no AI calls
        int calls = ai.callCount();
        postJson("/api/conversations/" + id + "/messages", user, Map.of("text", "One more")).andExpect(status().isConflict());
        postEmpty("/api/conversations/" + id + "/end", user).andExpect(status().isConflict());
        assertThat(ai.callCount()).isEqualTo(calls);
    }

    @Test
    void endingAnEmptySessionClosesItWithoutAnAiCall() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        long id = start(user, null);
        int calls = ai.callCount();
        postEmpty("/api/conversations/" + id + "/end", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.session.ended").value(true))
                .andExpect(jsonPath("$.session.fluencyScore").isEmpty())
                .andExpect(jsonPath("$.currentStreak").value(0));
        assertThat(ai.callCount()).isEqualTo(calls);
    }

    @Test
    void messageLimitIsEnforcedBeforeTheAiCall() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        long id = start(user, null);
        jdbc.update("update practice_sessions set user_message_count = 30 where id = ?", id);
        int calls = ai.callCount();
        postJson("/api/conversations/" + id + "/messages", user, Map.of("text", "Message thirty-one."))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This conversation has reached 30 messages. End it to see your scores."));
        assertThat(ai.callCount()).isEqualTo(calls);
    }

    @Test
    void sessionEndedDuringTheAiCallRejectsTheTurnAndSavesNothing() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        long id = start(user, null);
        ai.jsonWhile(() -> jdbc.update("update practice_sessions set ended_at = current_timestamp where id = ?", id),
                reply("Too late?"));
        postJson("/api/conversations/" + id + "/messages", user, Map.of("text", "A message while ending."))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This conversation has already ended"));
        assertThat(messages.findBySessionIdOrderByIdAsc(id)).hasSize(1); // only the opening message
        assertThat(sessions.findById(id).orElseThrow().getUserMessageCount()).isZero();
    }

    @Test
    void sessionsArePrivateAndListedNewestFirst() throws Exception {
        TestUser owner = registerWithLevel(CefrLevel.B1);
        TestUser other = registerWithLevel(CefrLevel.B1);
        long first = start(owner, Map.of("topic", "One"));
        long second = start(owner, Map.of("topic", "Two"));

        postJson("/api/conversations/" + first + "/messages", other, Map.of("text", "Not mine.")).andExpect(status().isNotFound());
        getJson("/api/conversations/" + first, other).andExpect(status().isNotFound());
        postEmpty("/api/conversations/" + first + "/end", other).andExpect(status().isNotFound());

        getJson("/api/conversations/" + first, owner)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.messages.length()").value(1));
        getJson("/api/conversations", owner)
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].sessionId").value(second));
        getJson("/api/conversations", other).andExpect(jsonPath("$.totalElements").value(0));
        postJson("/api/conversations/" + first + "/messages", owner, Map.of("text", "  ")).andExpect(status().isBadRequest());
    }
}
