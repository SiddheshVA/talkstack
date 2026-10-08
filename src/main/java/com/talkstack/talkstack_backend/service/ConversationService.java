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
import com.talkstack.talkstack_backend.dto.ConversationSummaryResponse;
import com.talkstack.talkstack_backend.dto.ConversationTurnResponse;
import com.talkstack.talkstack_backend.dto.CorrectionItem;
import com.talkstack.talkstack_backend.dto.PageResponse;
import com.talkstack.talkstack_backend.entity.Mistake;
import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.SessionMessage;
import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.UserDailyWord;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.DailyWordStatus;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import com.talkstack.talkstack_backend.exception.ConflictException;
import com.talkstack.talkstack_backend.exception.InvalidRequestException;
import com.talkstack.talkstack_backend.exception.ResourceNotFoundException;
import com.talkstack.talkstack_backend.repository.MistakeRepository;
import com.talkstack.talkstack_backend.repository.PracticeSessionRepository;
import com.talkstack.talkstack_backend.repository.SessionMessageRepository;
import com.talkstack.talkstack_backend.repository.UserDailyWordRepository;
import com.talkstack.talkstack_backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Text conversation practice. Every AI call runs outside DB transactions; results are saved
 * afterwards in one transaction that re-checks the session under a row lock.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ConversationService {

    private static final int MAX_USER_MESSAGES = 30;
    private static final int HISTORY_MESSAGES = 10;
    private static final int MAX_CORRECTIONS_PER_TURN = 3;
    private static final int MAX_HISTORY_PAGE_SIZE = 50;
    private static final Pattern MESSAGES_TAGS = Pattern.compile("(?i)</?messages>");

    private final UserRepository userRepository;
    private final PracticeSessionRepository practiceSessionRepository;
    private final SessionMessageRepository sessionMessageRepository;
    private final MistakeRepository mistakeRepository;
    private final UserDailyWordRepository userDailyWordRepository;
    private final AiChatService aiChatService;
    private final StreakService streakService;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    public ConversationStartResponse start(String email, ConversationStartRequest request) {
        User user = findUser(email);
        CefrLevel level = requireLevel(user);
        String topic = request == null || request.topic() == null || request.topic().isBlank()
                ? ConversationTopics.randomFor(level)
                : cleanTopic(request.topic());

        // AI first, so a failed call does not leave an empty session behind
        AiEntityReply<ConversationTurnResult> opening = aiChatService.conversationForEntity(
                systemPrompt(level, topic,
                        userDailyWordRepository.findByUserIdAndAssignedDateOrderByIdAsc(user.getId(), LocalDate.now(clock))),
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
            sessionMessageRepository.save(message(session, MessageSender.AI, openingText, null));
            return new ConversationStartResponse(session.getId(), topic, openingText);
        });
    }

    public ConversationTurnResponse sendMessage(String email, Long sessionId, ConversationMessageRequest request) {
        // All reads in one transaction: session + user (one query), recent history, the user's daily words
        TurnContext context = transactionTemplate.execute(status -> loadTurnContext(email, sessionId));
        PracticeSession session = context.session();
        ensureCanSend(session, session.getUserMessageCount());

        String text = request.text().trim();
        List<Message> conversation = new ArrayList<>(context.history());
        conversation.add(new UserMessage(text));

        LocalDate today = LocalDate.now(clock);
        List<UserDailyWord> todaysWords = context.dailyWords().stream()
                .filter(d -> today.equals(d.getAssignedDate()))
                .toList();
        AiEntityReply<ConversationTurnResult> turn = aiChatService.conversationForEntity(
                systemPrompt(requireLevel(session.getUser()), session.getTopic(), todaysWords),
                conversation,
                ConversationTurnResult.class,
                ConversationTurnResult::isComplete);
        String reply = turn.value().reply().trim();
        List<AiMistake> corrections = nonOverlapping(text, turn.value().corrections());

        // Server-side checks, no AI
        List<String> fillerWords = TextAnalysis.findFillerWords(text);
        List<UserDailyWord> dailyWordsUsed = context.dailyWords().stream()
                .filter(d -> TextAnalysis.containsWord(text, d.getWord().getWord()))
                .toList();
        // A learned daily word used later in conversation counts as real usage
        List<Long> learnedIds = dailyWordsUsed.stream()
                .filter(d -> d.getStatus() == DailyWordStatus.LEARNED)
                .map(UserDailyWord::getId)
                .toList();

        Long userId = session.getUser().getId();
        transactionTemplate.executeWithoutResult(status -> {
            // One statement re-checks (active, under the limit) and counts the message, holding the row lock
            int updated = practiceSessionRepository.incrementUserMessageCountIfActive(
                    sessionId, userId, SessionMode.CONVERSATION, MAX_USER_MESSAGES);
            if (updated == 0) {
                // Ended or hit the limit during the AI call: report which (error path only)
                PracticeSession current = findConversation(sessionId, userId, false);
                ensureCanSend(current, current.getUserMessageCount());
                throw new ConflictException("This conversation can no longer accept messages");
            }

            // References only: no SELECT for entities that are already known
            PracticeSession sessionRef = practiceSessionRepository.getReferenceById(sessionId);
            User userRef = userRepository.getReferenceById(userId);
            sessionMessageRepository.save(message(sessionRef, MessageSender.USER, text, request.speakingSeconds()));
            sessionMessageRepository.save(message(sessionRef, MessageSender.AI, reply, null));
            mistakeRepository.saveAll(corrections.stream().map(m -> toMistake(userRef, sessionRef, m)).toList());
            if (!learnedIds.isEmpty()) {
                userDailyWordRepository.incrementTimesUsedLater(learnedIds);
            }
        });

        return new ConversationTurnResponse(
                reply,
                corrections.stream().map(CorrectionItem::from).toList(),
                fillerWords,
                distinctWords(dailyWordsUsed),
                MAX_USER_MESSAGES - session.getUserMessageCount() - 1);
    }

    private TurnContext loadTurnContext(String email, Long sessionId) {
        PracticeSession session = practiceSessionRepository.findWithUserByIdAndUserEmail(sessionId, email)
                .filter(s -> s.getMode() == SessionMode.CONVERSATION)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
        return new TurnContext(session, recentHistory(sessionId),
                userDailyWordRepository.findAllByUserId(session.getUser().getId()));
    }

    private record TurnContext(PracticeSession session, List<Message> history, List<UserDailyWord> dailyWords) {
    }

    public ConversationEndResponse end(String email, Long sessionId) {
        User user = findUser(email);
        PracticeSession session = findConversation(sessionId, user.getId(), false);
        ensureActive(session);
        List<SessionMessage> userMessages =
                sessionMessageRepository.findBySessionIdAndSenderOrderByIdAsc(sessionId, MessageSender.USER);

        if (userMessages.isEmpty()) {
            // Nothing to score: just close the session
            return transactionTemplate.execute(status -> {
                PracticeSession locked = findConversation(sessionId, user.getId(), true);
                ensureActive(locked);
                close(locked);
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
        log.info("Conversation {} scored by {}", sessionId, scored.provider());

        return transactionTemplate.execute(status -> {
            PracticeSession locked = findConversation(sessionId, user.getId(), true);
            ensureActive(locked);

            locked.setFluencyScore(score.fluencyScore());
            locked.setGrammarScore(score.grammarScore());
            locked.setVocabularyScore(score.vocabularyScore());
            locked.setSummary(score.summary().trim());
            locked.setStrengths(cleanItems(score.strengths()));
            locked.setWeaknesses(cleanItems(score.weaknesses()));
            locked.setScoringProvider(scored.provider());
            locked.setFillerWordCount(userMessages.stream()
                    .mapToInt(m -> TextAnalysis.findFillerWords(m.getText()).size())
                    .sum());
            locked.setWordsPerMinute(wordsPerMinute(userMessages));
            close(locked);

            User lockedUser = locked.getUser();
            streakService.recordActivity(lockedUser);
            return new ConversationEndResponse(ConversationSummaryResponse.from(locked, userMessages.size()),
                    lockedUser.getCurrentStreak());
        });
    }

    @Transactional(readOnly = true)
    public ConversationDetailResponse get(String email, Long sessionId) {
        User user = findUser(email);
        PracticeSession session = findConversation(sessionId, user.getId(), false);
        List<SessionMessage> messages = sessionMessageRepository.findBySessionIdOrderByIdAsc(sessionId);
        long userMessages = messages.stream().filter(m -> m.getSender() == MessageSender.USER).count();
        return new ConversationDetailResponse(
                ConversationSummaryResponse.from(session, userMessages),
                messages.stream().map(ConversationDetailResponse.MessageItem::from).toList(),
                mistakeRepository.findBySessionIdOrderByIdAsc(sessionId).stream().map(CorrectionItem::from).toList());
    }

    @Transactional(readOnly = true)
    public PageResponse<ConversationListItem> list(String email, int page, int size) {
        if (page < 0 || size < 1 || size > MAX_HISTORY_PAGE_SIZE) {
            throw new InvalidRequestException("page must be 0 or more and size between 1 and " + MAX_HISTORY_PAGE_SIZE);
        }
        User user = findUser(email);
        PageRequest pageable = PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "startedAt").and(Sort.by(Sort.Direction.DESC, "id")));
        return PageResponse.from(
                practiceSessionRepository.findByUserIdAndMode(user.getId(), SessionMode.CONVERSATION, pageable),
                ConversationListItem::from);
    }

    // ---- helpers ----

    private String systemPrompt(CefrLevel level, String topic, List<UserDailyWord> todaysWords) {
        String words = todaysWords.isEmpty()
                ? "none today"
                : todaysWords.stream().map(d -> "\"" + d.getWord().getWord() + "\"").collect(Collectors.joining(", "));
        return SystemPrompts.conversation(level.name(), topic, words);
    }

    private List<Message> recentHistory(Long sessionId) {
        List<SessionMessage> recent = new ArrayList<>(sessionMessageRepository.findTop10BySessionIdOrderByIdDesc(sessionId));
        Collections.reverse(recent);
        return recent.stream()
                .map(m -> m.getSender() == MessageSender.USER
                        ? (Message) new UserMessage(m.getText())
                        : new AssistantMessage(m.getText()))
                .toList();
    }

    private String scoringPrompt(List<SessionMessage> userMessages) {
        StringBuilder prompt = new StringBuilder("Score the learner's English in these messages.\n\n<messages>\n");
        for (int i = 0; i < userMessages.size(); i++) {
            String text = MESSAGES_TAGS.matcher(userMessages.get(i).getText()).replaceAll("");
            prompt.append(i + 1).append(". ").append(text.replaceAll("[\\r\\n]+", " ")).append('\n');
        }
        return prompt.append("</messages>").toString();
    }

    // Words per minute over the messages that came with speakingSeconds (voice input); null for text-only sessions
    private static Double wordsPerMinute(List<SessionMessage> userMessages) {
        int words = 0;
        int seconds = 0;
        for (SessionMessage m : userMessages) {
            if (m.getSpeakingSeconds() != null) {
                words += TextAnalysis.countWords(m.getText());
                seconds += m.getSpeakingSeconds();
            }
        }
        return seconds == 0 ? null : Math.round(words * 600.0 / seconds) / 10.0;
    }

    private void close(PracticeSession session) {
        LocalDateTime endedAt = LocalDateTime.now(clock);
        session.setEndedAt(endedAt);
        session.setDurationSeconds((int) Duration.between(session.getStartedAt(), endedAt).toSeconds());
    }

    private void ensureCanSend(PracticeSession session, long userMessages) {
        ensureActive(session);
        if (userMessages >= MAX_USER_MESSAGES) {
            throw new ConflictException("This conversation has reached " + MAX_USER_MESSAGES
                    + " messages. End it to see your scores.");
        }
    }

    private void ensureActive(PracticeSession session) {
        if (session.getEndedAt() != null) {
            throw new ConflictException("This conversation has already ended");
        }
    }

    private PracticeSession findConversation(Long sessionId, Long userId, boolean lock) {
        // Sessions of other users are reported as not found so their existence is not revealed
        return (lock
                ? practiceSessionRepository.findByIdAndUserIdForUpdate(sessionId, userId)
                : practiceSessionRepository.findByIdAndUserId(sessionId, userId))
                .filter(s -> s.getMode() == SessionMode.CONVERSATION)
                .orElseThrow(() -> new ResourceNotFoundException("Conversation not found"));
    }

    private CefrLevel requireLevel(User user) {
        if (user.getCurrentLevel() == null) {
            throw new ConflictException("Take the level test first");
        }
        return user.getCurrentLevel();
    }

    private SessionMessage message(PracticeSession session, MessageSender sender, String text, Integer speakingSeconds) {
        return SessionMessage.builder()
                .session(session)
                .sender(sender)
                .text(text)
                .speakingSeconds(speakingSeconds)
                .build();
    }

    /**
     * Keeps valid corrections that do not overlap in the user's text, preferring the smallest phrase,
     * at most MAX_CORRECTIONS_PER_TURN, in text order. A safety net for the prompt's no-overlap rule.
     */
    private List<AiMistake> nonOverlapping(String text, List<AiMistake> corrections) {
        if (corrections == null) {
            return List.of();
        }
        String lowerText = text.toLowerCase(Locale.ROOT);
        List<AiMistake> bySize = corrections.stream()
                .filter(m -> m != null && m.isComplete())
                .sorted(Comparator.comparingInt(m -> m.originalText().trim().length()))
                .toList();
        List<int[]> taken = new ArrayList<>();
        List<AiMistake> kept = new ArrayList<>();
        List<Integer> positions = new ArrayList<>();
        for (AiMistake m : bySize) {
            int start = lowerText.indexOf(m.originalText().trim().toLowerCase(Locale.ROOT));
            int end = start + m.originalText().trim().length();
            boolean overlaps = start >= 0 && taken.stream().anyMatch(r -> start < r[1] && r[0] < end);
            if (overlaps) {
                log.info("Dropped overlapping correction \"{}\"", m.originalText());
                continue;
            }
            if (start >= 0) {
                taken.add(new int[] {start, end});
            }
            kept.add(m);
            positions.add(start < 0 ? Integer.MAX_VALUE : start);
        }
        List<Integer> order = new ArrayList<>();
        for (int i = 0; i < kept.size(); i++) {
            order.add(i);
        }
        order.sort(Comparator.comparingInt(positions::get));
        return order.stream().map(kept::get).limit(MAX_CORRECTIONS_PER_TURN).toList();
    }

    private Mistake toMistake(User user, PracticeSession session, AiMistake m) {
        return Mistake.builder()
                .user(user)
                .session(session)
                .type(m.type())
                .originalText(m.originalText().trim())
                .correctedText(m.correctedText().trim())
                .explanation(m.explanation() == null ? null : m.explanation().trim())
                .build();
    }

    // The topic is user input that goes into the system prompt: one line, no quotes
    private static String cleanTopic(String topic) {
        return topic.replaceAll("[\\r\\n\"]+", " ").replaceAll("\\s+", " ").trim();
    }

    private static List<String> distinctWords(List<UserDailyWord> dailyWords) {
        Set<String> words = new LinkedHashSet<>();
        dailyWords.forEach(d -> words.add(d.getWord().getWord()));
        return List.copyOf(words);
    }

    // Trims items and drops null or blank ones the AI may return
    private static List<String> cleanItems(List<String> items) {
        if (items == null) {
            return List.of();
        }
        return items.stream()
                .filter(item -> item != null && !item.isBlank())
                .map(String::trim)
                .toList();
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
    }
}
