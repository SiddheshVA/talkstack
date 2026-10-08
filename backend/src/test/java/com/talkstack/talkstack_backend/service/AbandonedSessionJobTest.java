package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.ai.ConversationScoreResult;
import com.talkstack.talkstack_backend.ai.InterviewScoreResult;
import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.SessionMessage;
import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.InterviewDifficulty;
import com.talkstack.talkstack_backend.entity.enums.InterviewMode;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.entity.enums.RoundType;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import com.talkstack.talkstack_backend.repository.PracticeSessionRepository;
import com.talkstack.talkstack_backend.repository.SessionMessageRepository;
import com.talkstack.talkstack_backend.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * The test clock is 2026-10-08 12:00 (Asia/Kolkata); "inactive" means no message for 30 minutes.
 * Message times are set explicitly because Hibernate stamps them with the real time.
 */
class AbandonedSessionJobTest extends IntegrationTestBase {

    private static final ConversationScoreResult CONVERSATION_SCORE = new ConversationScoreResult(50.0, 45.0, 55.0,
            "Good effort.", List.of("Clear"), List.of("Tenses"));
    private static final InterviewScoreResult INTERVIEW_SCORE = new InterviewScoreResult(60.0, 50.0, 50.0, 50.0,
            "Solid answers.", List.of("Clear"), List.of("Examples"), List.of("Tip 1", "Tip 2", "Tip 3"));

    @Autowired
    private AbandonedSessionJob job;
    @Autowired
    private PracticeSessionRepository sessions;
    @Autowired
    private SessionMessageRepository messages;

    private User user(TestUser testUser) {
        return testUser.entity(userRepository);
    }

    private PracticeSession session(User user, SessionMode mode, String startedAt) {
        PracticeSession.PracticeSessionBuilder builder = PracticeSession.builder().user(user).mode(mode).topic("t")
                .startedAt(LocalDateTime.parse(startedAt));
        if (mode == SessionMode.INTERVIEW) {
            builder.interviewRole("Java Backend Developer").roundType(RoundType.TECHNICAL)
                    .interviewDifficulty(InterviewDifficulty.JUNIOR).interviewMode(InterviewMode.MOCK).questionCount(3);
        }
        return sessions.save(builder.build());
    }

    private void message(PracticeSession session, MessageSender sender, String text, String at) {
        SessionMessage m = messages.save(SessionMessage.builder().session(session).sender(sender).text(text).build().withFillerWords());
        jdbc.update("update session_messages set created_at = ? where id = ?", LocalDateTime.parse(at), m.getId());
    }

    private PracticeSession reload(PracticeSession session) {
        return sessions.findById(session.getId()).orElseThrow();
    }

    @Test
    void abandonedConversationIsScoredAsOfItsLastMessageAndCountsForThatDay() throws Exception {
        TestUser testUser = registerWithLevel(CefrLevel.B1);
        User user = user(testUser);
        user.setCurrentStreak(2);
        user.setLongestStreak(2);
        user.setLastActiveDate(today().minusDays(2));
        userRepository.save(user);

        PracticeSession s = session(user, SessionMode.CONVERSATION, "2026-10-07T23:30");
        message(s, MessageSender.AI, "Hi! What did you do today?", "2026-10-07T23:30");
        message(s, MessageSender.USER, "Um, I fixed a bug.", "2026-10-07T23:40");
        message(s, MessageSender.AI, "Nice! How?", "2026-10-07T23:41");
        message(s, MessageSender.USER, "I added an index to the table.", "2026-10-07T23:50");

        ai.json(CONVERSATION_SCORE);
        assertThat(job.run()).isEqualTo(new AbandonedSessionJob.Result(1, 0, 0, 0));

        PracticeSession saved = reload(s);
        assertThat(saved.getEndedAt()).isEqualTo(LocalDateTime.parse("2026-10-07T23:50"));
        assertThat(saved.getDurationSeconds()).isEqualTo(1200);
        assertThat(saved.isAutoClosed()).isTrue();
        assertThat(saved.getFluencyScore()).isEqualTo(50.0);
        assertThat(saved.getFillerWordCount()).isEqualTo(1);
        assertThat(saved.getScoringModel()).isEqualTo("openai/gpt-oss-120b");
        assertThat(ai.lastCall().temperature()).isEqualTo(0.0);

        // The streak counts the day of the last message (yesterday), not today
        User after = user(testUser);
        assertThat(after.getLastActiveDate()).isEqualTo(today().minusDays(1));
        // Last active the day before the message, so the streak continues; counting today would have reset it to 1
        assertThat(after.getCurrentStreak()).isEqualTo(3);
        assertThat(after.getLongestStreak()).isEqualTo(3);
        getJson("/api/dashboard/summary", testUser).andExpect(jsonPath("$.streak.displayStreak").value(3));
    }

    @Test
    void abandonedInterviewIsScored() throws Exception {
        User user = user(registerWithLevel(CefrLevel.B1));
        PracticeSession s = session(user, SessionMode.INTERVIEW, "2026-10-08T10:00");
        message(s, MessageSender.AI, "What is a HashMap?", "2026-10-08T10:00");
        message(s, MessageSender.USER, "A map of keys to values.", "2026-10-08T10:05");

        ai.json(INTERVIEW_SCORE);
        assertThat(job.run().scored()).isEqualTo(1);
        PracticeSession saved = reload(s);
        assertThat(saved.getContentScore()).isEqualTo(60.0);
        assertThat(saved.getImprovementTips()).hasSize(3);
        assertThat(saved.getEndedAt()).isEqualTo(LocalDateTime.parse("2026-10-08T10:05"));
        assertThat(user.getId()).isNotNull();
    }

    @Test
    void sessionWithoutUserMessagesIsClosedWithoutAnAiCallAndNotCounted() throws Exception {
        TestUser testUser = registerWithLevel(CefrLevel.B1);
        PracticeSession s = session(user(testUser), SessionMode.CONVERSATION, "2026-10-08T11:00");
        message(s, MessageSender.AI, "Hello! Ready to talk?", "2026-10-08T11:00");

        assertThat(job.run()).isEqualTo(new AbandonedSessionJob.Result(0, 1, 0, 0));
        PracticeSession saved = reload(s);
        assertThat(saved.getEndedAt()).isEqualTo(LocalDateTime.parse("2026-10-08T11:00"));
        assertThat(saved.isAutoClosed()).isTrue();
        assertThat(saved.getFluencyScore()).isNull();
        assertThat(ai.callCount()).isZero();
        assertThat(user(testUser).getLastActiveDate()).isNull(); // no streak for an empty session
        getJson("/api/dashboard/summary", testUser).andExpect(jsonPath("$.totals.sessions").value(0));
    }

    @Test
    void recentlyActiveSessionsAreLeftAlone() throws Exception {
        User user = user(registerWithLevel(CefrLevel.B1));
        PracticeSession s = session(user, SessionMode.CONVERSATION, "2026-10-08T10:00");
        message(s, MessageSender.USER, "Still here and talking.", "2026-10-08T11:45"); // 15 min ago
        PracticeSession fresh = session(user, SessionMode.INTERVIEW, "2026-10-08T11:40"); // no messages, 20 min old

        assertThat(job.run()).isEqualTo(new AbandonedSessionJob.Result(0, 0, 0, 0));
        assertThat(reload(s).getEndedAt()).isNull();
        assertThat(reload(fresh).getEndedAt()).isNull();
    }

    @Test
    void scoringFailureIsSkippedAndRetriedOnTheNextRun() throws Exception {
        User user = user(registerWithLevel(CefrLevel.B1));
        PracticeSession s = session(user, SessionMode.CONVERSATION, "2026-10-08T09:00");
        message(s, MessageSender.USER, "My last message before leaving.", "2026-10-08T09:10");

        ai.rateLimited().rateLimited().rateLimited();
        assertThat(job.run()).isEqualTo(new AbandonedSessionJob.Result(0, 0, 1, 0));
        assertThat(reload(s).getEndedAt()).isNull();

        ai.json(CONVERSATION_SCORE);
        assertThat(job.run().scored()).isEqualTo(1);
        assertThat(reload(s).getFluencyScore()).isEqualTo(50.0);
    }

    @Test
    void sessionThatKeepsFailingIsClosedUnscoredAfter24Hours() throws Exception {
        User user = user(registerWithLevel(CefrLevel.B1));
        PracticeSession s = session(user, SessionMode.CONVERSATION, "2026-10-07T10:00");
        message(s, MessageSender.USER, "This was a long time ago.", "2026-10-07T10:30"); // 25.5 h ago

        ai.text("not json").rateLimited().rateLimited();
        assertThat(job.run().failed()).isEqualTo(1);
        PracticeSession saved = reload(s);
        assertThat(saved.getEndedAt()).isEqualTo(LocalDateTime.parse("2026-10-07T10:30"));
        assertThat(saved.isAutoClosed()).isTrue();
        assertThat(saved.getFluencyScore()).isNull();
    }

    @Test
    void atMostFiveSessionsAreScoredPerRun() throws Exception {
        User user = user(registerWithLevel(CefrLevel.B1));
        for (int i = 0; i < 7; i++) {
            PracticeSession s = session(user, SessionMode.CONVERSATION, "2026-10-08T0" + i + ":00");
            message(s, MessageSender.USER, "Message number " + i + " here.", "2026-10-08T0" + i + ":10");
        }
        PracticeSession empty = session(user, SessionMode.CONVERSATION, "2026-10-08T08:00"); // no AI needed

        for (int i = 0; i < 5; i++) {
            ai.json(CONVERSATION_SCORE);
        }
        assertThat(job.run()).isEqualTo(new AbandonedSessionJob.Result(5, 1, 0, 0));
        assertThat(reload(empty).getEndedAt()).isNotNull();

        ai.json(CONVERSATION_SCORE).json(CONVERSATION_SCORE);
        assertThat(job.run().scored()).isEqualTo(2);
        assertThat(ai.remainingSteps()).isZero();
        assertThat(sessions.findAll()).allMatch(s -> s.getEndedAt() != null);
    }

    @Test
    void levelTestsLeftOpenForADayAreClosed() throws Exception {
        TestUser testUser = registerWithLevel(CefrLevel.B1);
        PracticeSession stale = session(user(testUser), SessionMode.LEVEL_TEST, "2026-10-07T11:00"); // 25 h ago
        PracticeSession recent = session(user(testUser), SessionMode.LEVEL_TEST, "2026-10-08T10:00");

        assertThat(job.run().levelTestsClosed()).isEqualTo(1);
        PracticeSession closed = reload(stale);
        assertThat(closed.getEndedAt()).isEqualTo(LocalDateTime.now(clock));
        assertThat(closed.getDurationSeconds()).isZero();
        assertThat(closed.isAutoClosed()).isTrue();
        assertThat(reload(recent).getEndedAt()).isNull();
        assertThat(ai.callCount()).isZero();

        // Submitting it now is too late, and it is not counted as a finished session
        List<Map<String, Object>> answers = java.util.stream.IntStream.rangeClosed(1, 5)
                .mapToObj(i -> Map.<String, Object>of("questionIndex", i, "answer", "This is a long enough answer " + i))
                .toList();
        postJson("/api/level-test/" + stale.getId() + "/submit", testUser, Map.of("answers", answers))
                .andExpect(status().isConflict());
        getJson("/api/dashboard/summary", testUser).andExpect(jsonPath("$.totals.sessionsByMode.LEVEL_TEST").value(0));
    }

    @Test
    void userCannotContinueASessionTheJobEnded() throws Exception {
        TestUser testUser = registerWithLevel(CefrLevel.B1);
        PracticeSession s = session(user(testUser), SessionMode.CONVERSATION, "2026-10-08T09:00");
        message(s, MessageSender.USER, "I went for lunch after this.", "2026-10-08T09:05");
        ai.json(CONVERSATION_SCORE);
        job.run();
        postJson("/api/conversations/" + s.getId() + "/messages", testUser, Map.of("text", "I am back now."))
                .andExpect(status().isConflict());
        getJson("/api/conversations/" + s.getId(), testUser)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.session.ended").value(true))
                .andExpect(jsonPath("$.session.fluencyScore").value(50.0));
    }
}
