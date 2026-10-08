package com.talkstack.talkstack_backend.controller;

import com.talkstack.talkstack_backend.ai.AiMistake;
import com.talkstack.talkstack_backend.ai.DailyWordsResult;
import com.talkstack.talkstack_backend.ai.DailyWordsResult.GeneratedWord;
import com.talkstack.talkstack_backend.ai.SentenceCheckResult;
import com.talkstack.talkstack_backend.dto.DailyWordsTodayResponse;
import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.MistakeType;
import com.talkstack.talkstack_backend.entity.enums.WordCategory;
import com.talkstack.talkstack_backend.repository.MistakeRepository;
import com.talkstack.talkstack_backend.repository.UserDailyWordRepository;
import com.talkstack.talkstack_backend.repository.WordRepository;
import com.talkstack.talkstack_backend.service.DailyWordService;
import com.talkstack.talkstack_backend.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

import static com.talkstack.talkstack_backend.entity.enums.CefrLevel.B1;
import static com.talkstack.talkstack_backend.entity.enums.CefrLevel.B2;
import static com.talkstack.talkstack_backend.entity.enums.CefrLevel.C1;
import static com.talkstack.talkstack_backend.entity.enums.WordCategory.EVERYDAY;
import static com.talkstack.talkstack_backend.entity.enums.WordCategory.INTERVIEW;
import static com.talkstack.talkstack_backend.entity.enums.WordCategory.TECH;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class DailyWordsIntegrationTest extends IntegrationTestBase {

    @Autowired
    private UserDailyWordRepository dailyWords;
    @Autowired
    private WordRepository words;
    @Autowired
    private MistakeRepository mistakes;
    @Autowired
    private DailyWordService dailyWordService;

    private static GeneratedWord word(String text, CefrLevel level, WordCategory category) {
        return new GeneratedWord(text, "meaning of " + text, "We use " + text + " in a sentence at work.", level, category);
    }

    /** A valid set for a B1 user: 3 x B1 + 2 x B2, all three categories. */
    private static DailyWordsResult validB1Set(String suffix) {
        return new DailyWordsResult(List.of(
                word("refactor" + suffix, B1, TECH),
                word("catch up" + suffix, B1, EVERYDAY),
                word("team player" + suffix, B1, INTERVIEW),
                word("in the long run" + suffix, B2, EVERYDAY),
                word("trade-off" + suffix, B2, TECH)));
    }

    private JsonNode today(TestUser user) throws Exception {
        return json(getJson("/api/daily-words/today", user).andExpect(status().isOk()).andReturn());
    }

    private static List<String> texts(JsonNode today) {
        List<String> result = new ArrayList<>();
        today.get("words").forEach(w -> result.add(w.get("word").asString()));
        return result;
    }

    @Test
    void userWithoutLevelMustTakeTheLevelTest() throws Exception {
        getJson("/api/daily-words/today", register())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Take the level test first"));
        assertThat(ai.callCount()).isZero();
    }

    @Test
    void generatesFiveWordsOnceAndReturnsTheSameWordsAfterwards() throws Exception {
        TestUser user = registerWithLevel(B1);
        ai.json(validB1Set(""));
        JsonNode first = today(user);
        assertThat(texts(first)).containsExactly("refactor", "catch up", "team player", "in the long run", "trade-off");
        assertThat(first.get("date").asString()).isEqualTo(today().toString());

        JsonNode second = today(user);
        assertThat(texts(second)).isEqualTo(texts(first));
        assertThat(second.get("words").get(0).get("id").asLong()).isEqualTo(first.get("words").get(0).get("id").asLong());
        assertThat(ai.callCount()).isEqualTo(1); // no new AI call
        assertThat(ai.lastCall().model().model()).isEqualTo("openai/gpt-oss-120b"); // generation chain
        assertThat(ai.lastCall().temperature()).isNull();
        assertThat(ai.lastCall().lastUserMessage()).contains("Return exactly 5 items: 3 at level B1 and 2 at level B2");
    }

    @Test
    void repeatedDuplicateAndWrongLevelWordsAreDroppedAndReplacedInOneMoreCall() throws Exception {
        TestUser user = registerWithLevel(B1);
        ai.json(validB1Set(""));
        today(user); // day 1: user now has "trade-off" among others
        clock.advance(Duration.ofDays(1));

        ai.json(new DailyWordsResult(List.of(
                        word("TRADE-OFF", B1, TECH),          // given before (different case): dropped
                        word("walk you through", B1, INTERVIEW),
                        word("walk you through", B1, INTERVIEW), // duplicate in the batch: dropped
                        word("paradigm shift", C1, TECH),      // wrong level for a B1 user: dropped
                        word("on the same page", B2, EVERYDAY))))
                .json(new DailyWordsResult(List.of(
                        word("deploy", B1, TECH),
                        word("deadline", B1, EVERYDAY),
                        word("stakeholder", B2, INTERVIEW))));

        JsonNode day2 = today(user);
        assertThat(texts(day2)).containsExactly("walk you through", "on the same page", "deploy", "deadline", "stakeholder");
        assertThat(ai.callCount()).isEqualTo(3);

        String replacementRequest = ai.lastCall().lastUserMessage();
        assertThat(replacementRequest).contains("Return exactly 3 items: 2 at level B1 and 1 at level B2");
        assertThat(replacementRequest).contains("Required categories (at least one item of each): TECH");
        assertThat(replacementRequest).contains("walk you through").contains("on the same page").contains("trade-off");

        List<String> levels = new ArrayList<>();
        day2.get("words").forEach(w -> levels.add(w.get("level").asString()));
        assertThat(levels).containsExactlyInAnyOrder("B1", "B1", "B1", "B2", "B2");
    }

    @Test
    void savesWhatIsValidWhenTheReplacementRoundIsStillShort() throws Exception {
        TestUser user = registerWithLevel(B1);
        ai.json(new DailyWordsResult(List.of(word("deploy", B1, TECH), word("bad", C1, TECH))))
                .json(new DailyWordsResult(List.of(word("deadline", B1, EVERYDAY))));
        assertThat(texts(today(user))).containsExactly("deploy", "deadline");
    }

    @Test
    void noValidWordAfterBothRoundsIsBadGateway() throws Exception {
        TestUser user = registerWithLevel(B1);
        ai.json(new DailyWordsResult(List.of(word("too hard", C1, TECH)))).text("not json").rateLimited().rateLimited();
        getJson("/api/daily-words/today", user).andExpect(status().isBadGateway());
        assertThat(dailyWords.count()).isZero();
    }

    @Test
    void existingWordRowsAreReusedCaseInsensitively() throws Exception {
        TestUser first = registerWithLevel(B1);
        ai.json(validB1Set(""));
        today(first);
        long wordRows = words.count();

        TestUser second = registerWithLevel(B1);
        ai.json(new DailyWordsResult(List.of(
                word("REFACTOR", B1, TECH), word("Catch Up", B1, EVERYDAY), word("team player", B1, INTERVIEW),
                word("new phrase", B2, EVERYDAY), word("another one", B2, TECH))));
        today(second);
        assertThat(words.count()).isEqualTo(wordRows + 2);
    }

    @Test
    void twoParallelFirstRequestsCreateOnlyOneSet() throws Exception {
        TestUser user = registerWithLevel(B1);
        ai.json(validB1Set("")).json(validB1Set(" (second batch)"));

        CompletableFuture<DailyWordsTodayResponse> a = CompletableFuture.supplyAsync(() -> dailyWordService.today(user.email()));
        CompletableFuture<DailyWordsTodayResponse> b = CompletableFuture.supplyAsync(() -> dailyWordService.today(user.email()));
        List<Long> idsA = a.get().words().stream().map(w -> w.id()).toList();
        List<Long> idsB = b.get().words().stream().map(w -> w.id()).toList();

        assertThat(idsA).isEqualTo(idsB).hasSize(5);
        assertThat(dailyWords.count()).isEqualTo(5);
    }

    @Test
    void correctPracticeMarksTheWordLearnedAndCountsTheStreak() throws Exception {
        TestUser user = registerWithLevel(B1);
        ai.json(validB1Set(""));
        long id = today(user).get("words").get(0).get("id").asLong();

        ai.json(new SentenceCheckResult(List.of(), "Great sentence!", null));
        postJson("/api/daily-words/" + id + "/practice", user, Map.of("sentence", "We need to refactor this old module soon."))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.correct").value(true))
                .andExpect(jsonPath("$.status").value("LEARNED"))
                .andExpect(jsonPath("$.correctedSentence").isEmpty());
        assertThat(ai.lastCall().temperature()).isEqualTo(0.0);
        assertThat(ai.lastCall().lastUserMessage()).contains("<sentence>").contains("Target word or phrase: \"refactor\"");

        User saved = user.entity(userRepository);
        assertThat(saved.getCurrentStreak()).isEqualTo(1);
        assertThat(dailyWords.findById(id).orElseThrow().getUserSentence()).isEqualTo("We need to refactor this old module soon.");

        // Already learned: 409 without an AI call
        int calls = ai.callCount();
        postJson("/api/daily-words/" + id + "/practice", user, Map.of("sentence", "We need to refactor this old module soon."))
                .andExpect(status().isConflict());
        assertThat(ai.callCount()).isEqualTo(calls);
    }

    @Test
    void incorrectPracticeStaysPendingAndSavesTheIssuesAsMistakes() throws Exception {
        TestUser user = registerWithLevel(B1);
        ai.json(validB1Set(""));
        long id = today(user).get("words").get(0).get("id").asLong();

        ai.json(new SentenceCheckResult(List.of(
                new AiMistake(MistakeType.WORD_CHOICE, "refactor the banana", "peel the banana", "Refactor is for code."),
                new AiMistake(MistakeType.GRAMMAR, "he go", "he goes", "Third person singular.")),
                "Refactor is used for code, not food.", "Yesterday he refactored the payment module."));
        postJson("/api/daily-words/" + id + "/practice", user, Map.of("sentence", "Yesterday he go refactor the banana."))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.correct").value(false))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.correctedSentence").value("Yesterday he refactored the payment module."));
        assertThat(mistakes.findAll()).hasSize(2).allMatch(m -> m.getSession() == null);
        assertThat(user.entity(userRepository).getCurrentStreak()).isZero();
    }

    @Test
    void practiceRules() throws Exception {
        TestUser owner = registerWithLevel(B1);
        TestUser other = registerWithLevel(B1);
        ai.json(validB1Set(""));
        long id = today(owner).get("words").get(0).get("id").asLong();

        postJson("/api/daily-words/" + id + "/practice", other, Map.of("sentence", "This is a perfectly fine sentence."))
                .andExpect(status().isNotFound());
        postJson("/api/daily-words/" + id + "/practice", owner, Map.of("sentence", "Too short here"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.sentence").exists());

        clock.advance(Duration.ofDays(1));
        postJson("/api/daily-words/" + id + "/practice", owner, Map.of("sentence", "We need to refactor this old module soon."))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("You can only practise today's words"));
        assertThat(ai.callCount()).isEqualTo(1);
    }

    @Test
    void historyIsPaginatedNewestFirstWithStatusFilter() throws Exception {
        TestUser user = registerWithLevel(B1);
        ai.json(validB1Set(""));
        long first = today(user).get("words").get(0).get("id").asLong();
        ai.json(new SentenceCheckResult(List.of(), "Correct!", null));
        postJson("/api/daily-words/" + first + "/practice", user, Map.of("sentence", "We need to refactor this old module soon."));
        clock.advance(Duration.ofDays(1));
        ai.json(validB1Set(" two"));
        today(user);

        getJson("/api/daily-words/history?size=4", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(10))
                .andExpect(jsonPath("$.totalPages").value(3))
                .andExpect(jsonPath("$.content.length()").value(4))
                .andExpect(jsonPath("$.content[0].assignedDate").value(today().toString()));
        getJson("/api/daily-words/history?status=LEARNED", user)
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].word").value("refactor"));
        getJson("/api/daily-words/history?status=PENDING", user).andExpect(jsonPath("$.totalElements").value(9));
        getJson("/api/daily-words/history?status=FOO", user).andExpect(status().isBadRequest());
        getJson("/api/daily-words/history?size=51", user).andExpect(status().isBadRequest());
    }
}
