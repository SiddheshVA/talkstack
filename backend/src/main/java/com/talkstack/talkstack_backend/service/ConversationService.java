package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.ai.AiChatService;
import com.talkstack.talkstack_backend.ai.AiEntityReply;
import com.talkstack.talkstack_backend.ai.AiMistake;
import com.talkstack.talkstack_backend.ai.ConversationScoreResult;
import com.talkstack.talkstack_backend.ai.ConversationTurnResult;
import com.talkstack.talkstack_backend.ai.SystemPrompts;
import com.talkstack.talkstack_backend.dto.ConversationDetailResponse;
import com.talkstack.talkstack_backend.dto.ConversationEndResponse;
import com.talkstack.talkstack_backend.dto.ConversationListItem;
import com.talkstack.talkstack_backend.dto.ConversationMessageRequest;
import com.talkstack.talkstack_backend.dto.ConversationStartRequest;
import com.talkstack.talkstack_backend.dto.ConversationStartResponse;
import com.talkstack.talkstack_backend.dto.ConversationTopicsResponse;
import com.talkstack.talkstack_backend.dto.ConversationSummaryResponse;
import com.talkstack.talkstack_backend.dto.ConversationTurnResponse;
import com.talkstack.talkstack_backend.dto.CorrectionItem;
import com.talkstack.talkstack_backend.dto.PageResponse;
import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.SessionMessage;
import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.UserDailyWord;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import com.talkstack.talkstack_backend.exception.ConflictException;
import com.talkstack.talkstack_backend.repository.MistakeRepository;
import com.talkstack.talkstack_backend.repository.PracticeSessionRepository;
import com.talkstack.talkstack_backend.repository.SessionMessageRepository;
import com.talkstack.talkstack_backend.repository.UserDailyWordRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

import static com.talkstack.talkstack_backend.service.PracticeTurnSupport.MAX_USER_MESSAGES;

/**
 * Text conversation practice. Shared turn logic lives in PracticeTurnSupport; every AI call runs outside
 * DB transactions.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ConversationService {

    private static final String NOT_FOUND = "Conversation not found";
    private static final String ENDED = "This conversation has already ended";
    private static final Pattern MESSAGES_TAGS = Pattern.compile("(?i)</?messages>");

    private final PracticeSessionRepository practiceSessionRepository;
    private final SessionMessageRepository sessionMessageRepository;
    private final MistakeRepository mistakeRepository;
    private final UserDailyWordRepository userDailyWordRepository;
    private final AiChatService aiChatService;
    private final StreakService streakService;
    private final PracticeTurnSupport turns;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    /** Topics for `level`, or for the user's own level when none is given (B1 before the first level test). */
    @Transactional(readOnly = true)
    public ConversationTopicsResponse topics(String email, CefrLevel level) {
        CefrLevel resolved = level != null ? level : turns.findUser(email).getCurrentLevel();
        if (resolved == null) {
            resolved = CefrLevel.B1;
        }
        return new ConversationTopicsResponse(resolved, ConversationTopics.forLevel(resolved));
    }

    public ConversationStartResponse start(String email, ConversationStartRequest request) {
        User user = turns.findUser(email);
        CefrLevel level = turns.requireLevel(user);
        String topic = request == null || request.topic() == null || request.topic().isBlank()
                ? ConversationTopics.randomFor(level)
                : cleanTopic(request.topic());

        // AI first, so a failed call does not leave an empty session behind
        List<UserDailyWord> todaysWords =
                userDailyWordRepository.findByUserIdAndAssignedDateOrderByIdAsc(user.getId(), LocalDate.now(clock));
        AiEntityReply<ConversationTurnResult> opening = aiChatService.conversationForEntity(
                systemPrompt(level, topic, todaysWords),
                List.of(new UserMessage(SystemPrompts.CONVERSATION_OPENING_REQUEST)),
                ConversationTurnResult.class,
                ConversationTurnResult::isComplete);
        String openingText = opening.value().reply().trim();

        return transactionTemplate.execute(status -> {
            PracticeSession session = practiceSessionRepository.save(PracticeSession.builder()
                    .user(user)
                    .mode(SessionMode.CONVERSATION)
                    .topic(topic)
                    .startedAt(LocalDateTime.now(clock))
                    .build());
            sessionMessageRepository.save(turns.message(session, MessageSender.AI, openingText, null));
            return new ConversationStartResponse(session.getId(), topic, openingText);
        });
    }

    public ConversationTurnResponse sendMessage(String email, Long sessionId, ConversationMessageRequest request) {
        PracticeTurnSupport.TurnContext context = turns.loadTurn(email, sessionId, SessionMode.CONVERSATION, NOT_FOUND);
        PracticeSession session = context.session();
        ensureCanSend(session);

        String text = request.text().trim();
        List<Message> conversation = new ArrayList<>(turns.toAiMessages(context.history()));
        conversation.add(new UserMessage(text));

        AiEntityReply<ConversationTurnResult> turn = aiChatService.conversationForEntity(
                systemPrompt(turns.requireLevel(context.user()), session.getTopic(), turns.todaysWords(context.dailyWords())),
                conversation,
                ConversationTurnResult.class,
                ConversationTurnResult::isComplete);
        String reply = turn.value().reply().trim();
        List<AiMistake> corrections = turns.nonOverlapping(text, turn.value().corrections());
        PracticeTurnSupport.TextChecks checks = turns.analyze(text, context.dailyWords());

        Long userId = context.user().getId();
        turns.saveTurn(sessionId, userId,
                // One statement re-checks (active, under the limit) and counts the message, holding the row lock
                () -> practiceSessionRepository.incrementUserMessageCountIfActive(
                        sessionId, userId, SessionMode.CONVERSATION, MAX_USER_MESSAGES),
                // Ended or hit the limit during the AI call: report which (error path only)
                () -> ensureCanSend(turns.findSession(sessionId, userId, SessionMode.CONVERSATION, false, NOT_FOUND)),
                turns.message(null, MessageSender.USER, text, request.speakingSeconds()),
                turns.message(null, MessageSender.AI, reply, null),
                corrections,
                checks.learnedDailyWordIds());

        return new ConversationTurnResponse(
                reply,
                corrections.stream().map(CorrectionItem::from).toList(),
                checks.fillerWords(),
                checks.dailyWordsUsed(),
                MAX_USER_MESSAGES - session.getUserMessageCount() - 1);
    }

    public ConversationEndResponse end(String email, Long sessionId) {
        return finish(sessionId, turns.findUser(email).getId(), LocalDateTime.now(clock), false);
    }

    /**
     * Ends a conversation, scoring it if it has user messages. Used by the end endpoint (endedAt = now) and by the
     * abandoned-session job (endedAt = time of the last message, autoClosed = true). The streak counts the date
     * of endedAt.
     */
    public ConversationEndResponse finish(Long sessionId, Long userId, LocalDateTime endedAt, boolean autoClosed) {
        PracticeSession session = turns.findSession(sessionId, userId, SessionMode.CONVERSATION, false, NOT_FOUND);
        turns.ensureActive(session, ENDED);
        List<SessionMessage> userMessages =
                sessionMessageRepository.findBySessionIdAndSenderOrderByIdAsc(sessionId, MessageSender.USER);

        if (userMessages.isEmpty()) {
            // Nothing to score: just close the session
            return transactionTemplate.execute(status -> {
                PracticeSession locked = turns.findSession(sessionId, userId, SessionMode.CONVERSATION, true, NOT_FOUND);
                turns.ensureActive(locked, ENDED);
                locked.setAutoClosed(autoClosed);
                turns.close(locked, endedAt);
                return new ConversationEndResponse(ConversationSummaryResponse.from(locked, 0),
                        locked.getUser().getCurrentStreak());
            });
        }

        AiEntityReply<ConversationScoreResult> scored = aiChatService.scoreForEntity(
                SystemPrompts.CONVERSATION_SCORING,
                scoringPrompt(userMessages),
                ConversationScoreResult.class,
                ConversationScoreResult::isComplete);
        ConversationScoreResult score = scored.value();
        log.info("Conversation {} scored by {}", sessionId, scored.model());

        return transactionTemplate.execute(status -> {
            PracticeSession locked = turns.findSession(sessionId, userId, SessionMode.CONVERSATION, true, NOT_FOUND);
            turns.ensureActive(locked, ENDED);

            locked.setFluencyScore(score.fluencyScore());
            locked.setGrammarScore(score.grammarScore());
            locked.setVocabularyScore(score.vocabularyScore());
            locked.setSummary(score.summary().trim());
            locked.setStrengths(PracticeTurnSupport.cleanItems(score.strengths()));
            locked.setWeaknesses(PracticeTurnSupport.cleanItems(score.weaknesses()));
            locked.setScoringProvider(scored.provider());
            locked.setScoringModel(scored.model());
            locked.setFillerWordCount(turns.fillerWordCount(userMessages));
            locked.setWordsPerMinute(turns.wordsPerMinute(userMessages));
            locked.setAutoClosed(autoClosed);
            turns.close(locked, endedAt);

            User lockedUser = locked.getUser();
            streakService.recordActivity(lockedUser, endedAt.toLocalDate());
            return new ConversationEndResponse(ConversationSummaryResponse.from(locked, userMessages.size()),
                    lockedUser.getCurrentStreak());
        });
    }

    @Transactional(readOnly = true)
    public ConversationDetailResponse get(String email, Long sessionId) {
        User user = turns.findUser(email);
        PracticeSession session = turns.findSession(sessionId, user.getId(), SessionMode.CONVERSATION, false, NOT_FOUND);
        List<SessionMessage> messages = sessionMessageRepository.findBySessionIdOrderByIdAsc(sessionId);
        long userMessages = messages.stream().filter(m -> m.getSender() == MessageSender.USER).count();
        return new ConversationDetailResponse(
                ConversationSummaryResponse.from(session, userMessages),
                messages.stream().map(ConversationDetailResponse.MessageItem::from).toList(),
                mistakeRepository.findBySessionIdOrderByIdAsc(sessionId).stream().map(CorrectionItem::from).toList());
    }

    @Transactional(readOnly = true)
    public PageResponse<ConversationListItem> list(String email, int page, int size) {
        User user = turns.findUser(email);
        return PageResponse.from(
                practiceSessionRepository.findByUserIdAndMode(user.getId(), SessionMode.CONVERSATION, turns.newestFirst(page, size)),
                ConversationListItem::from);
    }

    // ---- helpers ----

    private String systemPrompt(CefrLevel level, String topic, List<UserDailyWord> todaysWords) {
        return SystemPrompts.conversation(level.name(), topic, turns.dailyWordsForPrompt(todaysWords));
    }

    private String scoringPrompt(List<SessionMessage> userMessages) {
        StringBuilder prompt = new StringBuilder("Score the learner's English in these messages.\n\n<messages>\n");
        for (int i = 0; i < userMessages.size(); i++) {
            String text = MESSAGES_TAGS.matcher(userMessages.get(i).getText()).replaceAll("");
            prompt.append(i + 1).append(". ").append(text.replaceAll("[\\r\\n]+", " ")).append('\n');
        }
        return prompt.append("</messages>").toString();
    }

    private void ensureCanSend(PracticeSession session) {
        turns.ensureActive(session, ENDED);
        if (session.getUserMessageCount() >= MAX_USER_MESSAGES) {
            throw new ConflictException("This conversation has reached " + MAX_USER_MESSAGES
                    + " messages. End it to see your scores.");
        }
    }

    // The topic is user input that goes into the system prompt: one line, no quotes
    private static String cleanTopic(String topic) {
        return topic.replaceAll("[\\r\\n\"]+", " ").replaceAll("\\s+", " ").trim();
    }
}
