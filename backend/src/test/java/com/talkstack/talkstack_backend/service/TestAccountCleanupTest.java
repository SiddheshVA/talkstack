package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.entity.Mistake;
import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.SessionMessage;
import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.entity.enums.MistakeType;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import com.talkstack.talkstack_backend.repository.MistakeRepository;
import com.talkstack.talkstack_backend.repository.PracticeSessionRepository;
import com.talkstack.talkstack_backend.repository.SessionMessageRepository;
import com.talkstack.talkstack_backend.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.LocalDateTime;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class TestAccountCleanupTest extends IntegrationTestBase {

    @Autowired
    private TestAccountCleanup cleanup;
    @Autowired
    private PracticeSessionRepository sessions;
    @Autowired
    private SessionMessageRepository messages;
    @Autowired
    private MistakeRepository mistakes;

    private void registerAs(String email) throws Exception {
        postJson("/api/auth/register", null, Map.of("name", "T", "email", email, "password", "Password123"));
    }

    @Test
    void matchesOnlyTestPrefixesAtExampleCom() {
        assertThat(TestAccountCleanup.isTestEmail("e2e.123@example.com")).isTrue();
        assertThat(TestAccountCleanup.isTestEmail("Shots.9@Example.com")).isTrue();
        assertThat(TestAccountCleanup.isTestEmail("dbg4.1@example.com")).isTrue();
        assertThat(TestAccountCleanup.isTestEmail("c.1@example.com")).isTrue();
        assertThat(TestAccountCleanup.isTestEmail("p.1@example.com")).isTrue();
        assertThat(TestAccountCleanup.isTestEmail("priya@example.com")).isFalse();
        assertThat(TestAccountCleanup.isTestEmail("e2e.1@gmail.com")).isFalse();
        assertThat(TestAccountCleanup.isTestEmail("chris@example.com")).isFalse();
    }

    @Test
    void deletesTestAccountsWithTheirDataAndKeepsOthers() throws Exception {
        registerAs("e2e.1@example.com");
        registerAs("shots.2@example.com");
        TestUser kept = register(); // userN@example.com
        // Give a test account dependent rows: a session with a message and a mistake
        registerAs("dbg.3@example.com");
        User tester = userRepository.findByEmail("dbg.3@example.com").orElseThrow();
        PracticeSession session = sessions.save(PracticeSession.builder().user(tester).mode(SessionMode.LEVEL_TEST)
                .topic("Level test").startedAt(LocalDateTime.now(clock)).build());
        messages.save(SessionMessage.builder().session(session).sender(MessageSender.USER).text("Hello there").build());
        mistakes.save(Mistake.builder().user(tester).session(session).type(MistakeType.GRAMMAR)
                .originalText("we does").correctedText("we do").build());

        assertThat(cleanup.findEmails()).containsExactly("dbg.3@example.com", "e2e.1@example.com", "shots.2@example.com");
        assertThat(cleanup.deleteAll()).isEqualTo(3);

        assertThat(userRepository.findAll()).extracting("email").containsExactly(kept.email());
        assertThat(jdbc.queryForObject("select count(*) from practice_sessions", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from session_messages", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from mistakes", Integer.class)).isZero();
        assertThat(cleanup.deleteAll()).isZero();
    }
}
