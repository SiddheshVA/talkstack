package com.talkstack.talkstack_backend.controller;

import com.talkstack.talkstack_backend.ai.LevelAssessmentResult;
import com.talkstack.talkstack_backend.entity.LevelAssessment;
import com.talkstack.talkstack_backend.entity.Mistake;
import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.SessionMessage;
import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.UserDailyWord;
import com.talkstack.talkstack_backend.entity.Word;
import com.talkstack.talkstack_backend.entity.enums.AssessmentType;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.DailyWordStatus;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.entity.enums.MistakeType;
import com.talkstack.talkstack_backend.entity.enums.RoundType;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import com.talkstack.talkstack_backend.entity.enums.WordCategory;
import com.talkstack.talkstack_backend.repository.LevelAssessmentRepository;
import com.talkstack.talkstack_backend.repository.MistakeRepository;
import com.talkstack.talkstack_backend.repository.PracticeSessionRepository;
import com.talkstack.talkstack_backend.repository.SessionMessageRepository;
import com.talkstack.talkstack_backend.repository.UserDailyWordRepository;
import com.talkstack.talkstack_backend.repository.WordRepository;
import com.talkstack.talkstack_backend.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Dashboard numbers on seeded data. The test clock is Thursday 2026-10-08 12:00 (Asia/Kolkata); the week
 * started on Monday 2026-10-05 and range=30d starts on 2026-09-09.
 */
class DashboardIntegrationTest extends IntegrationTestBase {

    @Autowired
    private PracticeSessionRepository sessions;
    @Autowired
    private SessionMessageRepository messages;
    @Autowired
    private MistakeRepository mistakes;
    @Autowired
    private LevelAssessmentRepository assessments;
    @Autowired
    private WordRepository words;
    @Autowired
    private UserDailyWordRepository dailyWords;

    private static LocalDateTime at(String text) {
        return LocalDateTime.parse(text);
    }

    // ---- seeding ----

    private PracticeSession session(User user, SessionMode mode, String start, int seconds, Double f, Double g, Double v,
                                    Integer fillers, List<String> weaknesses) {
        LocalDateTime started = at(start);
        return sessions.save(PracticeSession.builder().user(user).mode(mode).topic("t").startedAt(started)
                .endedAt(seconds < 0 ? null : started.plusSeconds(seconds)).durationSeconds(seconds < 0 ? null : seconds)
                .fluencyScore(f).grammarScore(g).vocabularyScore(v).fillerWordCount(fillers).weaknesses(weaknesses).build());
    }

    private PracticeSession interview(User user, String role, RoundType round, String start, int seconds, double content,
                                      double f, double g, double v, int fillers, int mainAnswered, List<String> weaknesses) {
        PracticeSession s = session(user, SessionMode.INTERVIEW, start, seconds, f, g, v, fillers, weaknesses);
        s.setInterviewRole(role);
        s.setRoundType(round);
        s.setContentScore(content);
        s.setQuestionCount(3);
        s.setMainQuestionsAnswered(mainAnswered);
        return sessions.save(s);
    }

    private void assessment(User user, String at, CefrLevel level, double f, double g, double v, AssessmentType type,
                            List<String> weaknesses) {
        LevelAssessment a = assessments.save(LevelAssessment.builder().user(user).level(level).fluencyScore(f)
                .grammarScore(g).vocabularyScore(v).type(type).weaknesses(weaknesses).build());
        jdbc.update("update level_assessments set assessed_at = ? where id = ?", at(at), a.getId());
    }

    private void message(PracticeSession session, String text, Integer speakingSeconds, String at) {
        SessionMessage m = messages.save(SessionMessage.builder().session(session).sender(MessageSender.USER).text(text)
                .speakingSeconds(speakingSeconds).build().withFillerWords());
        jdbc.update("update session_messages set created_at = ? where id = ?", at(at), m.getId());
    }

    private void mistake(User user, PracticeSession session, MistakeType type, String original, String corrected, String at) {
        Mistake m = mistakes.save(Mistake.builder().user(user).session(session).type(type).originalText(original)
                .correctedText(corrected).explanation("e").build());
        jdbc.update("update mistakes set created_at = ? where id = ?", at(at), m.getId());
    }

    private void dailyWords(User user, LocalDate date, int total, int learned) {
        for (int i = 0; i < total; i++) {
            Word word = words.save(Word.builder().word("word " + date + " " + i).meaning("m").exampleSentence("e")
                    .level(CefrLevel.B1).category(WordCategory.TECH).build());
            dailyWords.save(UserDailyWord.builder().user(user).word(word).assignedDate(date)
                    .status(i < learned ? DailyWordStatus.LEARNED : DailyWordStatus.PENDING).build());
        }
    }

    /** The main seeded user (see the class comment for the dates). */
    private TestUser seedMainUser() throws Exception {
        TestUser testUser = register();
        User user = testUser.entity(userRepository);
        user.setCurrentLevel(CefrLevel.B1);
        user.setCurrentStreak(3);
        user.setLongestStreak(6);
        user.setLastActiveDate(today());
        userRepository.save(user);

        assessment(user, "2026-09-20T10:00", CefrLevel.A2, 40, 36, 38, AssessmentType.INITIAL, List.of("Verb tenses", "Articles"));
        assessment(user, "2026-10-01T09:00", CefrLevel.B1, 51, 45, 48, AssessmentType.WEEKLY, List.of("verb tenses."));

        PracticeSession s1 = session(user, SessionMode.CONVERSATION, "2026-10-06T10:00", 600, 54.0, 48.0, 51.0, 4, List.of("Linking words", "Verb tenses"));
        PracticeSession s2 = session(user, SessionMode.CONVERSATION, "2026-10-08T09:00", 900, 60.0, 54.0, 57.0, 2, List.of("Articles"));
        s2.setWordsPerMinute(120.0);
        sessions.save(s2);
        PracticeSession s3 = interview(user, "Java Backend Developer", RoundType.TECHNICAL, "2026-10-07T18:00", 1200, 40, 57, 51, 54, 3, 3, List.of("Concrete examples"));
        interview(user, "Java Backend Developer", RoundType.HR, "2026-10-01T18:00", 600, 70, 48, 42, 45, 1, 2, null);
        interview(user, "Frontend Developer", RoundType.TECHNICAL, "2026-09-25T12:00", 600, 50, 45, 39, 42, 0, 3, List.of("Concrete examples"));
        session(user, SessionMode.LEVEL_TEST, "2026-10-01T08:50", 600, 51.0, 45.0, null, null, null);
        PracticeSession s7 = session(user, SessionMode.CONVERSATION, "2026-06-01T10:00", 300, 30.0, 30.0, 30.0, 5, null);
        session(user, SessionMode.CONVERSATION, "2026-10-08T11:00", -1, null, null, null, null, null); // still active

        message(s2, "Um, basically I like Java a lot.", 10, "2026-10-08T09:05");
        message(s2, "We deploy every week, you know, on Friday.", 8, "2026-10-08T09:10");
        message(s1, "Actually the build was slow.", null, "2026-10-06T10:05");
        message(s3, "Um I think, um, it uses locks.", null, "2026-10-07T18:05");
        message(s7, "Like, I was, like, late.", null, "2026-06-01T10:02");

        mistake(user, s1, MistakeType.GRAMMAR, "I have fixed", "I fixed", "2026-10-06T10:05");
        mistake(user, s2, MistakeType.GRAMMAR, "I have fixed.", "I fixed", "2026-10-08T09:05");
        mistake(user, s3, MistakeType.GRAMMAR, "i have  fixed", "I've fixed", "2026-10-07T18:05");
        mistake(user, s2, MistakeType.WORD_CHOICE, "make a photo", "take a photo", "2026-10-08T09:06");
        mistake(user, s3, MistakeType.GRAMMAR, "we was", "we were", "2026-10-07T18:06");
        mistake(user, null, MistakeType.WORD_CHOICE, "do a mistake", "make a mistake", "2026-10-08T10:00");
        mistake(user, s7, MistakeType.GRAMMAR, "he go", "he goes", "2026-06-01T10:02");

        dailyWords(user, today(), 5, 2);
        dailyWords(user, today().minusDays(1), 5, 3);
        return testUser;
    }

    /** Another user whose data must never show up in the main user's dashboard. */
    private TestUser seedOtherUser() throws Exception {
        TestUser testUser = registerWithLevel(CefrLevel.C1);
        User user = testUser.entity(userRepository);
        PracticeSession s = session(user, SessionMode.CONVERSATION, "2026-10-08T08:00", 600, 90.0, 90.0, 90.0, 9, List.of("Leak weakness"));
        interview(user, "Data Engineer", RoundType.HR, "2026-10-08T07:00", 600, 10, 90, 90, 90, 0, 3, List.of("Leak weakness"));
        message(s, "Um um um basically.", 60, "2026-10-08T08:05");
        mistake(user, s, MistakeType.PRONUNCIATION, "leak text", "leak", "2026-10-08T08:06");
        assessment(user, "2026-10-08T07:00", CefrLevel.C1, 90, 90, 90, AssessmentType.INITIAL, List.of("Leak weakness"));
        dailyWords(user, today(), 5, 5);
        return testUser;
    }

    // ---- seeded user: every number ----

    @Test
    void summary() throws Exception {
        TestUser user = seedMainUser();
        seedOtherUser();
        getJson("/api/dashboard/summary", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Test User"))
                .andExpect(jsonPath("$.currentLevel").value("B1"))
                .andExpect(jsonPath("$.levelTestRequired").value(false))
                .andExpect(jsonPath("$.latestAssessment.level").value("B1"))
                .andExpect(jsonPath("$.latestAssessment.type").value("WEEKLY"))
                .andExpect(jsonPath("$.latestAssessment.fluencyScore").value(51.0))
                .andExpect(jsonPath("$.latestAssessment.grammarScore").value(45.0))
                .andExpect(jsonPath("$.latestAssessment.vocabularyScore").value(48.0))
                .andExpect(jsonPath("$.latestAssessment.assessedAt").value("2026-10-01T09:00:00"))
                // (48 + 45 + 51 + 54 + 57) / 5 = 51: the assessment plus 4 sessions since; B1 band 41 -> B2 at 61
                .andExpect(jsonPath("$.levelProgress.averageScore").value(51.0))
                .andExpect(jsonPath("$.levelProgress.basedOnScores").value(5))
                .andExpect(jsonPath("$.levelProgress.nextLevel").value("B2"))
                .andExpect(jsonPath("$.levelProgress.bandStart").value(41))
                .andExpect(jsonPath("$.levelProgress.nextLevelStartsAt").value(61))
                .andExpect(jsonPath("$.levelProgress.progressPercent").value(50.0))
                .andExpect(jsonPath("$.levelProgress.pointsToNextLevel").value(10.0))
                .andExpect(jsonPath("$.levelRecheckDue").value(true)) // assessed 7 days 3 hours ago
                .andExpect(jsonPath("$.streak.displayStreak").value(3))
                .andExpect(jsonPath("$.streak.currentStreak").value(3))
                .andExpect(jsonPath("$.streak.longestStreak").value(6))
                .andExpect(jsonPath("$.streak.lastActiveDate").value("2026-10-08"))
                .andExpect(jsonPath("$.today.date").value("2026-10-08"))
                .andExpect(jsonPath("$.today.dailyWordsLearned").value(2))
                .andExpect(jsonPath("$.today.dailyWordsAssigned").value(5))
                .andExpect(jsonPath("$.today.dailyWordsGoal").value(5))
                .andExpect(jsonPath("$.today.practiceMinutes").value(15.0))
                .andExpect(jsonPath("$.totals.sessionsByMode.CONVERSATION").value(3)) // the active one does not count
                .andExpect(jsonPath("$.totals.sessionsByMode.INTERVIEW").value(3))
                .andExpect(jsonPath("$.totals.sessionsByMode.LEVEL_TEST").value(1))
                .andExpect(jsonPath("$.totals.sessions").value(7))
                .andExpect(jsonPath("$.totals.practiceMinutes").value(80.0))
                .andExpect(jsonPath("$.totals.minutesSpoken").value(0.3)) // 18 s of voice answers
                .andExpect(jsonPath("$.totals.wordsLearned").value(5))
                .andExpect(jsonPath("$.totals.interviewsCompleted").value(2))
                .andExpect(jsonPath("$.thisWeek.weekStart").value("2026-10-05"))
                .andExpect(jsonPath("$.thisWeek.sessions").value(3))
                .andExpect(jsonPath("$.thisWeek.practiceMinutes").value(45.0));
    }

    @Test
    void progress() throws Exception {
        TestUser user = seedMainUser();
        seedOtherUser();
        getJson("/api/dashboard/progress?range=30d", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.range").value("30d"))
                .andExpect(jsonPath("$.from").value("2026-09-09"))
                .andExpect(jsonPath("$.to").value("2026-10-08"))
                .andExpect(jsonPath("$.skills", hasSize(6)))
                .andExpect(jsonPath("$.skills[0].date").value("2026-09-20"))
                .andExpect(jsonPath("$.skills[0].fluency").value(40.0))
                .andExpect(jsonPath("$.skills[1].date").value("2026-09-25"))
                .andExpect(jsonPath("$.skills[1].vocabulary").value(42.0))
                // 2026-10-01: the B1 assessment and the HR interview on the same day are averaged
                .andExpect(jsonPath("$.skills[2].date").value("2026-10-01"))
                .andExpect(jsonPath("$.skills[2].fluency").value(49.5))
                .andExpect(jsonPath("$.skills[2].grammar").value(43.5))
                .andExpect(jsonPath("$.skills[2].vocabulary").value(46.5))
                .andExpect(jsonPath("$.skills[5].date").value("2026-10-08"))
                .andExpect(jsonPath("$.skills[5].fluency").value(60.0))
                .andExpect(jsonPath("$.interviewContent", hasSize(3)))
                .andExpect(jsonPath("$.interviewContent[0].date").value("2026-09-25"))
                .andExpect(jsonPath("$.interviewContent[0].value").value(50.0))
                .andExpect(jsonPath("$.interviewContent[1].value").value(70.0))
                .andExpect(jsonPath("$.interviewContent[2].date").value("2026-10-07"))
                .andExpect(jsonPath("$.interviewContent[2].value").value(40.0))
                .andExpect(jsonPath("$.levelHistory", hasSize(2)))
                .andExpect(jsonPath("$.levelHistory[0].date").value("2026-09-20"))
                .andExpect(jsonPath("$.levelHistory[0].level").value("A2"))
                .andExpect(jsonPath("$.levelHistory[0].levelIndex").value(2))
                .andExpect(jsonPath("$.levelHistory[1].level").value("B1"));

        getJson("/api/dashboard/progress?range=all", user)
                .andExpect(jsonPath("$.from").isEmpty())
                .andExpect(jsonPath("$.skills", hasSize(7)))
                .andExpect(jsonPath("$.skills[0].date").value("2026-06-01"))
                .andExpect(jsonPath("$.skills[0].fluency").value(30.0));
        getJson("/api/dashboard/progress?range=90d", user)
                .andExpect(jsonPath("$.from").value("2026-07-11"))
                .andExpect(jsonPath("$.skills", hasSize(6)));
        getJson("/api/dashboard/progress", user).andExpect(jsonPath("$.range").value("30d")); // default
    }

    @Test
    void mistakes() throws Exception {
        TestUser user = seedMainUser();
        seedOtherUser();
        getJson("/api/dashboard/mistakes?range=30d", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.byType", hasSize(4)))
                .andExpect(jsonPath("$.byType[0].type").value("GRAMMAR"))
                .andExpect(jsonPath("$.byType[0].count").value(4))
                .andExpect(jsonPath("$.byType[1].type").value("WORD_CHOICE"))
                .andExpect(jsonPath("$.byType[1].count").value(2))
                .andExpect(jsonPath("$.byType[2].type").value("PRONUNCIATION"))
                .andExpect(jsonPath("$.byType[2].count").value(0)) // the other user's mistake does not leak
                .andExpect(jsonPath("$.byType[3].count").value(0))
                // "I have fixed", "I have fixed." and "i have  fixed" are one mistake
                .andExpect(jsonPath("$.topRepeated", hasSize(4)))
                .andExpect(jsonPath("$.topRepeated[0].text").value("i have fixed"))
                .andExpect(jsonPath("$.topRepeated[0].count").value(3))
                .andExpect(jsonPath("$.topRepeated[0].correctedText").value("I fixed"))
                .andExpect(jsonPath("$.topRepeated[0].type").value("GRAMMAR"))
                .andExpect(jsonPath("$.topRepeated[0].lastSeen").value("2026-10-08T09:05:00"))
                .andExpect(jsonPath("$.topRepeated[1].text").value("do a mistake"))
                .andExpect(jsonPath("$.topRepeated[2].text").value("make a photo"))
                .andExpect(jsonPath("$.topRepeated[3].text").value("we was"))
                .andExpect(jsonPath("$.weeklyTrend", hasSize(3)))
                .andExpect(jsonPath("$.weeklyTrend[0].weekStart").value("2026-09-21"))
                .andExpect(jsonPath("$.weeklyTrend[0].mistakes").value(0))
                .andExpect(jsonPath("$.weeklyTrend[0].sessions").value(1))
                .andExpect(jsonPath("$.weeklyTrend[1].weekStart").value("2026-09-28"))
                .andExpect(jsonPath("$.weeklyTrend[1].sessions").value(2))
                .andExpect(jsonPath("$.weeklyTrend[2].weekStart").value("2026-10-05"))
                .andExpect(jsonPath("$.weeklyTrend[2].mistakes").value(5)) // daily-word mistake excluded
                .andExpect(jsonPath("$.weeklyTrend[2].sessions").value(3))
                .andExpect(jsonPath("$.weeklyTrend[2].mistakesPerSession").value(1.67));

        getJson("/api/dashboard/mistakes?range=ALL", user)
                .andExpect(jsonPath("$.byType[0].count").value(5))
                .andExpect(jsonPath("$.topRepeated", hasSize(5)));
    }

    @Test
    void fluency() throws Exception {
        TestUser user = seedMainUser();
        seedOtherUser();
        getJson("/api/dashboard/fluency?range=30d", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fillersPerSession", hasSize(5)))
                .andExpect(jsonPath("$.fillersPerSession[0].date").value("2026-09-25"))
                .andExpect(jsonPath("$.fillersPerSession[0].value").value(0.0))
                .andExpect(jsonPath("$.fillersPerSession[2].date").value("2026-10-06"))
                .andExpect(jsonPath("$.fillersPerSession[2].value").value(4.0))
                .andExpect(jsonPath("$.fillersPerSession[2].sessions").value(1))
                .andExpect(jsonPath("$.fillersPerSession[4].value").value(2.0))
                // voice answers on 2026-10-08: 3 fillers in 18 s
                .andExpect(jsonPath("$.fillersPerMinute", hasSize(1)))
                .andExpect(jsonPath("$.fillersPerMinute[0].date").value("2026-10-08"))
                .andExpect(jsonPath("$.fillersPerMinute[0].value").value(10.0))
                .andExpect(jsonPath("$.wordsPerMinute", hasSize(1)))
                .andExpect(jsonPath("$.wordsPerMinute[0].value").value(120.0))
                .andExpect(jsonPath("$.topFillerWords", hasSize(4)))
                .andExpect(jsonPath("$.topFillerWords[0].word").value("um"))
                .andExpect(jsonPath("$.topFillerWords[0].count").value(3))
                .andExpect(jsonPath("$.topFillerWords[1].word").value("actually"))
                .andExpect(jsonPath("$.topFillerWords[2].word").value("basically"))
                .andExpect(jsonPath("$.topFillerWords[3].word").value("you know"));

        getJson("/api/dashboard/fluency?range=all", user)
                .andExpect(jsonPath("$.topFillerWords[1].word").value("like"))
                .andExpect(jsonPath("$.topFillerWords[1].count").value(2));
    }

    @Test
    void interviews() throws Exception {
        TestUser user = seedMainUser();
        seedOtherUser();
        getJson("/api/dashboard/interviews", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.byRole", hasSize(2)))
                .andExpect(jsonPath("$.byRole[0].name").value("Frontend Developer"))
                .andExpect(jsonPath("$.byRole[0].interviews").value(1))
                .andExpect(jsonPath("$.byRole[0].averageContentScore").value(50.0))
                .andExpect(jsonPath("$.byRole[1].name").value("Java Backend Developer"))
                .andExpect(jsonPath("$.byRole[1].interviews").value(2))
                .andExpect(jsonPath("$.byRole[1].averageContentScore").value(55.0))
                .andExpect(jsonPath("$.byRoundType", hasSize(2)))
                .andExpect(jsonPath("$.byRoundType[0].name").value("HR"))
                .andExpect(jsonPath("$.byRoundType[0].averageContentScore").value(70.0))
                .andExpect(jsonPath("$.byRoundType[1].name").value("TECHNICAL"))
                .andExpect(jsonPath("$.byRoundType[1].averageContentScore").value(45.0))
                .andExpect(jsonPath("$.recent", hasSize(3)))
                .andExpect(jsonPath("$.recent[0].date").value("2026-10-07"))
                .andExpect(jsonPath("$.recent[0].roundType").value("TECHNICAL"))
                .andExpect(jsonPath("$.recent[0].contentScore").value(40.0))
                .andExpect(jsonPath("$.recent[1].roundType").value("HR"))
                .andExpect(jsonPath("$.recent[2].role").value("Frontend Developer"))
                // HR has only 1 interview, so TECHNICAL is the weakest round with at least 2
                .andExpect(jsonPath("$.weakestRoundType.name").value("TECHNICAL"))
                .andExpect(jsonPath("$.weakestRoundType.averageContentScore").value(45.0));
    }

    @Test
    void weakAreas() throws Exception {
        TestUser user = seedMainUser();
        seedOtherUser();
        getJson("/api/dashboard/weak-areas", user)
                .andExpect(status().isOk())
                // From the 5 newest sources: Oct 8, Oct 7, Oct 6 sessions, the Oct 1 assessment, the Sep 25 interview
                .andExpect(jsonPath("$.weaknesses", hasSize(4)))
                .andExpect(jsonPath("$.weaknesses[0].text").value("Concrete examples"))
                .andExpect(jsonPath("$.weaknesses[0].count").value(2))
                .andExpect(jsonPath("$.weaknesses[0].lastSeen").value("2026-10-07T18:20:00"))
                .andExpect(jsonPath("$.weaknesses[1].text").value("Verb tenses")) // "verb tenses." counted with it
                .andExpect(jsonPath("$.weaknesses[1].count").value(2))
                .andExpect(jsonPath("$.weaknesses[2].text").value("Articles"))
                .andExpect(jsonPath("$.weaknesses[2].count").value(1)) // the Sep 20 assessment is the 6th source
                .andExpect(jsonPath("$.weaknesses[3].text").value("Linking words"))
                .andExpect(jsonPath("$.topMistakeTypes", hasSize(2)))
                .andExpect(jsonPath("$.topMistakeTypes[0].type").value("GRAMMAR"))
                .andExpect(jsonPath("$.topMistakeTypes[0].count").value(4))
                .andExpect(jsonPath("$.topMistakeTypes[1].type").value("WORD_CHOICE"))
                .andExpect(jsonPath("$.mistakeTypesFrom").value("2026-09-09"));
    }

    @Test
    void otherUserOnlySeesTheirOwnData() throws Exception {
        seedMainUser();
        TestUser other = seedOtherUser();
        getJson("/api/dashboard/summary", other)
                .andExpect(jsonPath("$.totals.sessions").value(2))
                .andExpect(jsonPath("$.totals.wordsLearned").value(5))
                .andExpect(jsonPath("$.totals.minutesSpoken").value(1.0));
        getJson("/api/dashboard/interviews", other)
                .andExpect(jsonPath("$.byRole", hasSize(1)))
                .andExpect(jsonPath("$.byRole[0].name").value("Data Engineer"));
        getJson("/api/dashboard/weak-areas", other)
                .andExpect(jsonPath("$.weaknesses", hasSize(1)))
                .andExpect(jsonPath("$.weaknesses[0].text").value("Leak weakness"))
                .andExpect(jsonPath("$.weaknesses[0].count").value(3));
        getJson("/api/dashboard/mistakes", other).andExpect(jsonPath("$.topRepeated", hasSize(1)));
    }

    @Autowired
    private jakarta.persistence.EntityManagerFactory entityManagerFactory;

    @Test
    void eachEndpointUsesOnlyAFewQueries() throws Exception {
        TestUser user = seedMainUser();
        org.hibernate.stat.Statistics stats = entityManagerFactory.unwrap(org.hibernate.SessionFactory.class).getStatistics();
        // Includes the JWT filter's user lookup and the service's own user lookup
        Map<String, Integer> maxStatements = Map.of(
                "/api/dashboard/summary", 7,
                "/api/dashboard/progress?range=all", 5,
                "/api/dashboard/mistakes?range=all", 6,
                "/api/dashboard/fluency?range=all", 5,
                "/api/dashboard/interviews", 5,
                "/api/dashboard/weak-areas", 5);
        for (Map.Entry<String, Integer> e : maxStatements.entrySet()) {
            stats.clear();
            getJson(e.getKey(), user).andExpect(status().isOk());
            assertThat(stats.getPrepareStatementCount()).as(e.getKey()).isBetween(1L, (long) e.getValue());
        }
    }

    @Autowired
    private com.talkstack.talkstack_backend.service.FillerWordBackfill fillerWordBackfill;

    @Test
    void backfillFillsFillerWordsOnOlderMessagesAndTheDashboardUsesThem() throws Exception {
        TestUser user = seedMainUser();
        // Simulate rows saved before the columns existed
        jdbc.update("update session_messages set filler_word_count = null, filler_words = null");

        assertThat(fillerWordBackfill.backfill()).isEqualTo(5);
        assertThat(fillerWordBackfill.backfill()).isZero(); // nothing left
        SessionMessage first = messages.findAll().stream()
                .filter(m -> m.getText().startsWith("Um, basically")).findFirst().orElseThrow();
        assertThat(first.getFillerWordCount()).isEqualTo(2);
        assertThat(first.getFillerWords()).containsExactly("um", "basically");

        getJson("/api/dashboard/fluency?range=30d", user)
                .andExpect(jsonPath("$.fillersPerMinute[0].value").value(10.0))
                .andExpect(jsonPath("$.topFillerWords[0].word").value("um"))
                .andExpect(jsonPath("$.topFillerWords[0].count").value(3));
    }

    // ---- empty user, validation, auth ----

    @Test
    void newUserGetsValidEmptyResponses() throws Exception {
        TestUser user = register();
        getJson("/api/dashboard/summary", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currentLevel").isEmpty())
                .andExpect(jsonPath("$.levelTestRequired").value(true))
                .andExpect(jsonPath("$.latestAssessment").isEmpty())
                .andExpect(jsonPath("$.levelProgress").isEmpty())
                .andExpect(jsonPath("$.levelRecheckDue").value(false))
                .andExpect(jsonPath("$.streak.displayStreak").value(0))
                .andExpect(jsonPath("$.streak.longestStreak").value(0))
                .andExpect(jsonPath("$.today.dailyWordsAssigned").value(0))
                .andExpect(jsonPath("$.totals.sessions").value(0))
                .andExpect(jsonPath("$.totals.sessionsByMode.INTERVIEW").value(0))
                .andExpect(jsonPath("$.totals.practiceMinutes").value(0.0))
                .andExpect(jsonPath("$.thisWeek.sessions").value(0));
        getJson("/api/dashboard/progress?range=all", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.skills", hasSize(0)))
                .andExpect(jsonPath("$.interviewContent", hasSize(0)))
                .andExpect(jsonPath("$.levelHistory", hasSize(0)));
        getJson("/api/dashboard/mistakes", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.byType", hasSize(4)))
                .andExpect(jsonPath("$.byType[0].count").value(0))
                .andExpect(jsonPath("$.topRepeated", hasSize(0)))
                .andExpect(jsonPath("$.weeklyTrend", hasSize(0)));
        getJson("/api/dashboard/fluency", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fillersPerSession", hasSize(0)))
                .andExpect(jsonPath("$.fillersPerMinute", hasSize(0)))
                .andExpect(jsonPath("$.wordsPerMinute", hasSize(0)))
                .andExpect(jsonPath("$.topFillerWords", hasSize(0)));
        getJson("/api/dashboard/interviews", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.byRole", hasSize(0)))
                .andExpect(jsonPath("$.recent", hasSize(0)))
                .andExpect(jsonPath("$.weakestRoundType").isEmpty());
        getJson("/api/dashboard/weak-areas", user)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.weaknesses", hasSize(0)))
                .andExpect(jsonPath("$.topMistakeTypes", hasSize(0)));
        assertThat(ai.callCount()).isZero(); // no AI anywhere in the dashboard
    }

    @Test
    void invalidRangeIsBadRequestAndTokenIsRequired() throws Exception {
        TestUser user = register();
        for (String url : List.of("/api/dashboard/progress?range=7d", "/api/dashboard/mistakes?range=30",
                "/api/dashboard/fluency?range=year")) {
            getJson(url, user)
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.message").value("range must be one of 30d, 90d or all"));
        }
        getJson("/api/dashboard/summary", null).andExpect(status().isUnauthorized());
    }

    // ---- streak and re-check rules ----

    private void setStreak(TestUser testUser, int current, int longest, LocalDate lastActive) {
        User user = testUser.entity(userRepository);
        user.setCurrentStreak(current);
        user.setLongestStreak(longest);
        user.setLastActiveDate(lastActive);
        userRepository.save(user);
    }

    @Test
    void displayStreakIsZeroOnlyWhenLastActiveBeforeYesterday() throws Exception {
        TestUser user = register();
        Map<LocalDate, Integer> expected = Map.of(today(), 4, today().minusDays(1), 4, today().minusDays(2), 0);
        for (Map.Entry<LocalDate, Integer> e : expected.entrySet()) {
            setStreak(user, 4, 4, e.getKey());
            getJson("/api/dashboard/summary", user)
                    .andExpect(jsonPath("$.streak.displayStreak").value(e.getValue()))
                    .andExpect(jsonPath("$.streak.currentStreak").value(4));
        }
    }

    @Test
    void longestStreakIsMaintainedByRealActivity() throws Exception {
        TestUser user = register();
        setStreak(user, 2, 2, today().minusDays(1));
        completeLevelTest(user);
        getJson("/api/dashboard/summary", user)
                .andExpect(jsonPath("$.streak.currentStreak").value(3))
                .andExpect(jsonPath("$.streak.longestStreak").value(3));

        setStreak(user, 5, 5, today().minusDays(3));
        completeLevelTest(user);
        getJson("/api/dashboard/summary", user)
                .andExpect(jsonPath("$.streak.currentStreak").value(1))
                .andExpect(jsonPath("$.streak.longestStreak").value(5));
    }

    private void completeLevelTest(TestUser user) throws Exception {
        long sessionId = json(postEmpty("/api/level-test/start", user).andReturn()).get("sessionId").asLong();
        ai.json(new LevelAssessmentResult(CefrLevel.B1, 50.0, 50.0, 50.0, null, List.of(), List.of(), "Summary.", List.of()));
        List<Map<String, Object>> answers = java.util.stream.IntStream.rangeClosed(1, 5)
                .mapToObj(i -> Map.<String, Object>of("questionIndex", i, "answer", "This is a long enough answer number " + i))
                .toList();
        postJson("/api/level-test/" + sessionId + "/submit", user, Map.of("answers", answers)).andExpect(status().isOk());
    }

    @Test
    void levelRecheckIsDueFromDaySeven() throws Exception {
        TestUser user = registerWithLevel(CefrLevel.B1);
        LocalDateTime now = LocalDateTime.now(clock);
        Map<LocalDateTime, Boolean> cases = new java.util.LinkedHashMap<>();
        cases.put(now.minusDays(6), false);
        cases.put(now.minusDays(7).plusMinutes(1), false); // one minute short of 7 days
        cases.put(now.minusDays(7), true); // exactly 7 days: due on the same weekday
        cases.put(now.minusDays(8), true);
        for (Map.Entry<LocalDateTime, Boolean> c : cases.entrySet()) {
            jdbc.update("delete from level_assessments");
            assessment(user.entity(userRepository), c.getKey().toString(), CefrLevel.B1, 50, 50, 50, AssessmentType.INITIAL, null);
            getJson("/api/dashboard/summary", user).andExpect(jsonPath("$.levelRecheckDue").value(c.getValue()));
        }
    }
}
