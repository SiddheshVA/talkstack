package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.ai.AiMistake;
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
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.function.IntSupplier;
import java.util.stream.Collectors;

/**
 * Turn logic shared by spoken-practice features (conversation and interview): loading a turn with few
 * DB round trips, server-side text checks, the correction overlap guard, saving a turn behind a
 * conditional UPDATE, and end-of-session helpers. AI calls stay in the feature services, outside
 * any transaction.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class PracticeTurnSupport {

    public static final int MAX_USER_MESSAGES = 30;
    public static final int MAX_CORRECTIONS_PER_TURN = 5;
    private static final int MAX_HISTORY_PAGE_SIZE = 50;

    private final UserRepository userRepository;
    private final PracticeSessionRepository practiceSessionRepository;
    private final SessionMessageRepository sessionMessageRepository;
    private final MistakeRepository mistakeRepository;
    private final UserDailyWordRepository userDailyWordRepository;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    /** Everything a turn needs, loaded before the AI call. */
    public record TurnContext(PracticeSession session, List<SessionMessage> history, List<UserDailyWord> dailyWords) {
        public User user() {
            return session.getUser();
        }
    }

    /** Server-side checks of the user's text (no AI). */
    public record TextChecks(List<String> fillerWords, List<String> dailyWordsUsed, List<Long> learnedDailyWordIds) {
    }

    /**
     * All reads in one transaction: the session with its user (one query, scoped to the user's email),
     * the last 10 messages and the user's daily words.
     */
    public TurnContext loadTurn(String email, Long sessionId, SessionMode mode, String notFoundMessage) {
        return transactionTemplate.execute(status -> {
            PracticeSession session = practiceSessionRepository.findWithUserByIdAndUserEmail(sessionId, email)
                    .filter(s -> s.getMode() == mode)
                    .orElseThrow(() -> new ResourceNotFoundException(notFoundMessage));
            List<SessionMessage> history = new ArrayList<>(sessionMessageRepository.findTop10BySessionIdOrderByIdDesc(sessionId));
            Collections.reverse(history);
            return new TurnContext(session, history, userDailyWordRepository.findAllByUserId(session.getUser().getId()));
        });
    }

    public List<Message> toAiMessages(List<SessionMessage> history) {
        return history.stream()
                .map(m -> m.getSender() == MessageSender.USER
                        ? (Message) new UserMessage(m.getText())
                        : new AssistantMessage(m.getText()))
                .toList();
    }

    public List<UserDailyWord> todaysWords(List<UserDailyWord> dailyWords) {
        LocalDate today = LocalDate.now(clock);
        return dailyWords.stream().filter(d -> today.equals(d.getAssignedDate())).toList();
    }

    /** Today's words formatted for a system prompt. */
    public String dailyWordsForPrompt(List<UserDailyWord> todaysWords) {
        return todaysWords.isEmpty()
                ? "none today"
                : todaysWords.stream().map(d -> "\"" + d.getWord().getWord() + "\"").collect(Collectors.joining(", "));
    }

    public TextChecks analyze(String text, List<UserDailyWord> dailyWords) {
        List<UserDailyWord> used = dailyWords.stream()
                .filter(d -> TextAnalysis.containsWord(text, d.getWord().getWord()))
                .toList();
        Set<String> usedWords = new LinkedHashSet<>();
        used.forEach(d -> usedWords.add(d.getWord().getWord()));
        // A learned daily word used later counts as real usage
        List<Long> learnedIds = used.stream()
                .filter(d -> d.getStatus() == DailyWordStatus.LEARNED)
                .map(UserDailyWord::getId)
                .toList();
        return new TextChecks(TextAnalysis.findFillerWords(text), List.copyOf(usedWords), learnedIds);
    }

    /**
     * A safety net for the prompts' no-overlap rule: keeps valid corrections that do not overlap in the
     * user's text (the smallest phrase wins), then returns at most MAX_CORRECTIONS_PER_TURN in the AI's
     * order, which is most important first.
     */
    public List<AiMistake> nonOverlapping(String text, List<AiMistake> corrections) {
        if (corrections == null) {
            return List.of();
        }
        List<AiMistake> valid = corrections.stream()
                .filter(m -> m != null && m.isComplete())
                .toList();
        String lowerText = text.toLowerCase(Locale.ROOT);
        List<int[]> taken = new ArrayList<>();
        Set<AiMistake> kept = new HashSet<>();
        for (AiMistake m : valid.stream().sorted(Comparator.comparingInt(m -> m.originalText().trim().length())).toList()) {
            int start = lowerText.indexOf(m.originalText().trim().toLowerCase(Locale.ROOT));
            int end = start + m.originalText().trim().length();
            if (start >= 0 && taken.stream().anyMatch(r -> start < r[1] && r[0] < end)) {
                log.info("Dropped overlapping correction \"{}\"", m.originalText());
                continue;
            }
            if (start >= 0) {
                taken.add(new int[] {start, end});
            }
            kept.add(m);
        }
        return valid.stream()
                .filter(kept::contains)
                .limit(MAX_CORRECTIONS_PER_TURN)
                .toList();
    }

    /**
     * Saves a turn in one transaction. {@code reserve} runs first and must be a conditional UPDATE that
     * re-checks the session state and returns the number of rows updated; on 0, {@code onRejected} runs
     * and must throw. Messages get the session set here; entities are referenced, not re-loaded.
     */
    public void saveTurn(Long sessionId, Long userId, IntSupplier reserve, Runnable onRejected,
                         SessionMessage userMessage, SessionMessage aiMessage,
                         List<AiMistake> corrections, List<Long> learnedDailyWordIds) {
        transactionTemplate.executeWithoutResult(status -> {
            if (reserve.getAsInt() == 0) {
                onRejected.run();
                throw new ConflictException("This session can no longer accept messages");
            }
            PracticeSession sessionRef = practiceSessionRepository.getReferenceById(sessionId);
            User userRef = userRepository.getReferenceById(userId);
            userMessage.setSession(sessionRef);
            aiMessage.setSession(sessionRef);
            sessionMessageRepository.save(userMessage);
            sessionMessageRepository.save(aiMessage);
            mistakeRepository.saveAll(corrections.stream().map(m -> toMistake(userRef, sessionRef, m)).toList());
            if (!learnedDailyWordIds.isEmpty()) {
                userDailyWordRepository.incrementTimesUsedLater(learnedDailyWordIds);
            }
        });
    }

    // ---- lookups and checks ----

    public User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
    }

    public CefrLevel requireLevel(User user) {
        if (user.getCurrentLevel() == null) {
            throw new ConflictException("Take the level test first");
        }
        return user.getCurrentLevel();
    }

    /** Finds a session of the given mode owned by the user; other users' sessions are reported as not found. */
    public PracticeSession findSession(Long sessionId, Long userId, SessionMode mode, boolean lock, String notFoundMessage) {
        return (lock
                ? practiceSessionRepository.findByIdAndUserIdForUpdate(sessionId, userId)
                : practiceSessionRepository.findByIdAndUserId(sessionId, userId))
                .filter(s -> s.getMode() == mode)
                .orElseThrow(() -> new ResourceNotFoundException(notFoundMessage));
    }

    public void ensureActive(PracticeSession session, String endedMessage) {
        if (session.getEndedAt() != null) {
            throw new ConflictException(endedMessage);
        }
    }

    public PageRequest newestFirst(int page, int size) {
        if (page < 0 || size < 1 || size > MAX_HISTORY_PAGE_SIZE) {
            throw new InvalidRequestException("page must be 0 or more and size between 1 and " + MAX_HISTORY_PAGE_SIZE);
        }
        return PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "startedAt").and(Sort.by(Sort.Direction.DESC, "id")));
    }

    // ---- building and ending ----

    public SessionMessage message(PracticeSession session, MessageSender sender, String text, Integer speakingSeconds) {
        return SessionMessage.builder()
                .session(session)
                .sender(sender)
                .text(text)
                .speakingSeconds(speakingSeconds)
                .build()
                .withFillerWords();
    }

    public void close(PracticeSession session, LocalDateTime endedAt) {
        session.setEndedAt(endedAt);
        session.setDurationSeconds((int) Math.max(0, Duration.between(session.getStartedAt(), endedAt).toSeconds()));
    }

    public int fillerWordCount(List<SessionMessage> userMessages) {
        // Stored per message; computed for any row the backfill has not reached yet
        return userMessages.stream()
                .mapToInt(m -> m.getFillerWordCount() != null ? m.getFillerWordCount() : TextAnalysis.findFillerWords(m.getText()).size())
                .sum();
    }

    // Words per minute over the messages that came with speakingSeconds (voice input); null for text-only sessions
    public Double wordsPerMinute(List<SessionMessage> userMessages) {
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

    // Trims items and drops null or blank ones the AI may return
    public static List<String> cleanItems(List<String> items) {
        if (items == null) {
            return List.of();
        }
        return items.stream()
                .filter(item -> item != null && !item.isBlank())
                .map(String::trim)
                .toList();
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
}
