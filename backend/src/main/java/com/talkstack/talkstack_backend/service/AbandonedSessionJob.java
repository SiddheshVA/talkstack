package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.config.JobProperties;
import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import com.talkstack.talkstack_backend.exception.ConflictException;
import com.talkstack.talkstack_backend.repository.PracticeSessionRepository;
import com.talkstack.talkstack_backend.repository.SessionMessageRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Ends sessions the user walked away from:
 * - CONVERSATION and INTERVIEW sessions with no new message for inactiveAfter (30 min) are ended as if the user had
 *   ended them at their last message: scored if they have user messages (through the normal fallback chain, at most
 *   maxScoredPerRun per run), and the streak counts the day of the last message. Without user messages they are just
 *   closed. A scoring failure is skipped and retried next run; after giveUpAfter (24 h) the session is closed unscored.
 * - LEVEL_TEST sessions started more than levelTestAfter (24 h) ago are closed.
 */
@Slf4j
@Component
@EnableConfigurationProperties(JobProperties.class)
public class AbandonedSessionJob {

    private static final int MAX_CANDIDATES_PER_RUN = 50;

    private final JobProperties.AbandonedSessions settings;
    private final PracticeSessionRepository practiceSessionRepository;
    private final SessionMessageRepository sessionMessageRepository;
    private final ConversationService conversationService;
    private final InterviewService interviewService;
    private final PracticeTurnSupport turns;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    public AbandonedSessionJob(JobProperties properties, PracticeSessionRepository practiceSessionRepository,
                               SessionMessageRepository sessionMessageRepository, ConversationService conversationService,
                               InterviewService interviewService, PracticeTurnSupport turns,
                               TransactionTemplate transactionTemplate, Clock clock) {
        this.settings = properties.abandonedSessions();
        this.practiceSessionRepository = practiceSessionRepository;
        this.sessionMessageRepository = sessionMessageRepository;
        this.conversationService = conversationService;
        this.interviewService = interviewService;
        this.turns = turns;
        this.transactionTemplate = transactionTemplate;
        this.clock = clock;
    }

    /** What one run did. */
    public record Result(int scored, int closedWithoutScores, int failed, int levelTestsClosed) {
    }

    @Scheduled(initialDelayString = "PT1M", fixedDelayString = "${talkstack.jobs.abandoned-sessions.interval}")
    public void scheduledRun() {
        Result result = run();
        if (result.scored() + result.closedWithoutScores() + result.failed() + result.levelTestsClosed() > 0) {
            log.info("Abandoned sessions: {}", result);
        }
    }

    public Result run() {
        LocalDateTime now = LocalDateTime.now(clock);
        int scored = 0;
        int closed = 0;
        int failed = 0;

        List<Object[]> candidates = practiceSessionRepository.findInactive(
                List.of(SessionMode.CONVERSATION, SessionMode.INTERVIEW), now.minus(settings.inactiveAfter()),
                PageRequest.of(0, MAX_CANDIDATES_PER_RUN));
        for (Object[] row : candidates) {
            Long sessionId = (Long) row[0];
            Long userId = (Long) row[1];
            SessionMode mode = (SessionMode) row[2];
            LocalDateTime lastActivity = (LocalDateTime) row[3];
            boolean needsScoring = sessionMessageRepository.countBySessionIdAndSender(sessionId, MessageSender.USER) > 0;
            if (needsScoring && scored + failed >= settings.maxScoredPerRun()) {
                continue; // AI budget for this run is used; sessions without messages are still closed
            }
            try {
                if (mode == SessionMode.CONVERSATION) {
                    conversationService.finish(sessionId, userId, lastActivity, true);
                } else {
                    interviewService.finish(sessionId, userId, lastActivity, true);
                }
                if (needsScoring) {
                    scored++;
                } else {
                    closed++;
                }
            } catch (ConflictException e) {
                // Ended by the user in the meantime
            } catch (RuntimeException e) {
                failed++;
                if (lastActivity.isBefore(now.minus(settings.giveUpAfter()))) {
                    log.warn("Closing abandoned session {} without scores after repeated failures: {}", sessionId, e.getMessage());
                    closeWithoutScores(sessionId, userId, mode, lastActivity);
                } else {
                    log.warn("Could not score abandoned session {}, will retry: {}", sessionId, e.getMessage());
                }
            }
        }

        int levelTests = transactionTemplate.execute(status -> practiceSessionRepository.closeStaleSessions(
                SessionMode.LEVEL_TEST, now.minus(settings.levelTestAfter()), now));
        return new Result(scored, closed, failed, levelTests);
    }

    private void closeWithoutScores(Long sessionId, Long userId, SessionMode mode, LocalDateTime endedAt) {
        transactionTemplate.executeWithoutResult(status -> {
            PracticeSession session = turns.findSession(sessionId, userId, mode, true, "Session not found");
            if (session.getEndedAt() == null) {
                session.setAutoClosed(true);
                turns.close(session, endedAt);
            }
        });
    }
}
