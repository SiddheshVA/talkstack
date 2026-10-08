package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.ai.AiChatService;
import com.talkstack.talkstack_backend.ai.AiEntityReply;
import com.talkstack.talkstack_backend.ai.AiMistake;
import com.talkstack.talkstack_backend.ai.DailyWordsResult;
import com.talkstack.talkstack_backend.ai.DailyWordsResult.GeneratedWord;
import com.talkstack.talkstack_backend.ai.SentenceCheckResult;
import com.talkstack.talkstack_backend.ai.SystemPrompts;
import com.talkstack.talkstack_backend.dto.DailyWordResponse;
import com.talkstack.talkstack_backend.dto.DailyWordsTodayResponse;
import com.talkstack.talkstack_backend.dto.PageResponse;
import com.talkstack.talkstack_backend.dto.WordPracticeRequest;
import com.talkstack.talkstack_backend.dto.WordPracticeResponse;
import com.talkstack.talkstack_backend.entity.Mistake;
import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.UserDailyWord;
import com.talkstack.talkstack_backend.entity.Word;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.DailyWordStatus;
import com.talkstack.talkstack_backend.entity.enums.WordCategory;
import com.talkstack.talkstack_backend.exception.AiInvalidResponseException;
import com.talkstack.talkstack_backend.exception.ConflictException;
import com.talkstack.talkstack_backend.exception.InvalidRequestException;
import com.talkstack.talkstack_backend.exception.ResourceNotFoundException;
import com.talkstack.talkstack_backend.repository.MistakeRepository;
import com.talkstack.talkstack_backend.repository.UserDailyWordRepository;
import com.talkstack.talkstack_backend.repository.UserRepository;
import com.talkstack.talkstack_backend.repository.WordRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class DailyWordService {

    private static final int WORDS_PER_DAY = 5;
    private static final int WORDS_AT_USER_LEVEL = 3;
    private static final int GENERATION_ROUNDS = 2; // first request + one request for replacements
    private static final int MAX_PREVIOUS_WORDS_IN_PROMPT = 300;
    private static final int MAX_MISTAKES_SAVED = 5;
    private static final int MAX_HISTORY_PAGE_SIZE = 50;
    private static final Set<WordCategory> REQUIRED_CATEGORIES =
            EnumSet.of(WordCategory.EVERYDAY, WordCategory.TECH, WordCategory.INTERVIEW);
    private static final Pattern PROMPT_TAGS = Pattern.compile("(?i)</?(sentence|mistakes|previous_words)>");

    private final UserRepository userRepository;
    private final UserDailyWordRepository userDailyWordRepository;
    private final WordRepository wordRepository;
    private final MistakeRepository mistakeRepository;
    private final AiChatService aiChatService;
    private final StreakService streakService;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    /**
     * Returns today's words, generating them with one AI call on the first request of the day.
     * The AI call runs outside any transaction; saving happens under a lock on the user row, so
     * concurrent first requests cannot create two sets.
     */
    public DailyWordsTodayResponse today(String email) {
        User user = findUser(email);
        CefrLevel level = user.getCurrentLevel();
        if (level == null) {
            throw new ConflictException("Take the level test first");
        }

        LocalDate today = LocalDate.now(clock);
        List<UserDailyWord> existing = userDailyWordRepository.findByUserIdAndAssignedDateOrderByIdAsc(user.getId(), today);
        if (!existing.isEmpty()) {
            return toTodayResponse(today, existing);
        }

        List<GeneratedWord> generated = generateWords(user.getId(), level);
        return transactionTemplate.execute(status -> saveTodayWords(user.getId(), today, generated));
    }

    public WordPracticeResponse practice(String email, Long dailyWordId, WordPracticeRequest request) {
        User user = findUser(email);
        UserDailyWord dailyWord = userDailyWordRepository.findByIdAndUserId(dailyWordId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Daily word not found"));
        ensureCanPractice(dailyWord);

        String sentence = request.sentence().trim().replaceAll("\\s+", " ");
        AiEntityReply<SentenceCheckResult> reply = aiChatService.scoreForEntity(
                SystemPrompts.WORD_PRACTICE,
                buildPracticePrompt(dailyWord.getWord(), sentence),
                SentenceCheckResult.class,
                SentenceCheckResult::isComplete);
        log.info("Daily word {} practice checked by {}: correct={}, issues={}",
                dailyWordId, reply.provider(), reply.value().isCorrect(), reply.value().issues().size());

        return transactionTemplate.execute(status -> savePractice(user.getId(), dailyWordId, sentence, reply.value()));
    }

    @Transactional(readOnly = true)
    public PageResponse<DailyWordResponse> history(String email, DailyWordStatus status, int page, int size) {
        if (page < 0 || size < 1 || size > MAX_HISTORY_PAGE_SIZE) {
            throw new InvalidRequestException("page must be 0 or more and size between 1 and " + MAX_HISTORY_PAGE_SIZE);
        }
        User user = findUser(email);
        PageRequest pageable = PageRequest.of(page, size,
                Sort.by(Sort.Direction.DESC, "assignedDate").and(Sort.by(Sort.Direction.DESC, "id")));
        Page<UserDailyWord> result = status == null
                ? userDailyWordRepository.findByUserId(user.getId(), pageable)
                : userDailyWordRepository.findByUserIdAndStatus(user.getId(), status, pageable);
        return PageResponse.from(result, DailyWordResponse::from);
    }

    // ---- generation ----

    /**
     * Asks the AI for 5 items, then drops any that repeat a previous word, have the wrong level,
     * overflow a level slot or would leave a required category uncovered. If items were dropped,
     * asks once more for replacements.
     */
    private List<GeneratedWord> generateWords(Long userId, CefrLevel level) {
        CefrLevel nextLevel = nextLevel(level);
        List<String> previousWords = userDailyWordRepository.findWordTextsByUserId(userId);
        Set<String> usedKeys = previousWords.stream().map(DailyWordService::key).collect(Collectors.toCollection(HashSet::new));
        String mistakesBlock = mistakesBlock(userId);

        List<GeneratedWord> accepted = new ArrayList<>();
        for (int round = 1; round <= GENERATION_ROUNDS && accepted.size() < WORDS_PER_DAY; round++) {
            List<String> excluded = new ArrayList<>(accepted.stream().map(GeneratedWord::word).toList());
            excluded.addAll(previousWords.subList(0, Math.min(previousWords.size(), MAX_PREVIOUS_WORDS_IN_PROMPT)));

            String prompt = buildWordsPrompt(level, nextLevel, accepted, excluded, mistakesBlock);
            DailyWordsResult result = aiChatService.chatForEntity(
                    SystemPrompts.DAILY_WORDS, prompt, DailyWordsResult.class, DailyWordsResult::hasWords).value();

            int dropped = 0;
            for (GeneratedWord candidate : result.words()) {
                if (accepted.size() >= WORDS_PER_DAY) {
                    break;
                }
                if (acceptable(candidate, level, nextLevel, accepted, usedKeys)) {
                    accepted.add(trimmed(candidate));
                    usedKeys.add(key(candidate.word()));
                } else {
                    dropped++;
                }
            }
            log.info("Daily words round {} for user {}: {} accepted so far, {} dropped", round, userId, accepted.size(), dropped);
        }

        if (accepted.isEmpty()) {
            throw new AiInvalidResponseException();
        }
        if (accepted.size() < WORDS_PER_DAY) {
            log.warn("Only {} valid daily words for user {} after {} rounds", accepted.size(), userId, GENERATION_ROUNDS);
        }
        return accepted;
    }

    private boolean acceptable(GeneratedWord candidate, CefrLevel level, CefrLevel nextLevel,
                               List<GeneratedWord> accepted, Set<String> usedKeys) {
        if (candidate == null || !candidate.isComplete() || usedKeys.contains(key(candidate.word()))) {
            return false;
        }
        if (remainingSlots(candidate.level(), level, nextLevel, accepted) <= 0) {
            return false; // wrong level, or that level's slots are already filled
        }
        // Keep enough free slots to still cover every required category
        List<GeneratedWord> withCandidate = new ArrayList<>(accepted);
        withCandidate.add(candidate);
        int slotsLeftAfter = WORDS_PER_DAY - withCandidate.size();
        return slotsLeftAfter >= missingCategories(withCandidate).size();
    }

    private int remainingSlots(CefrLevel candidateLevel, CefrLevel level, CefrLevel nextLevel, List<GeneratedWord> accepted) {
        long atLevel = accepted.stream().filter(w -> w.level() == level).count();
        if (level == nextLevel) { // C2: all items at C2
            return candidateLevel == level ? (int) (WORDS_PER_DAY - atLevel) : 0;
        }
        if (candidateLevel == level) {
            return (int) (WORDS_AT_USER_LEVEL - atLevel);
        }
        if (candidateLevel == nextLevel) {
            long above = accepted.stream().filter(w -> w.level() == nextLevel).count();
            return (int) (WORDS_PER_DAY - WORDS_AT_USER_LEVEL - above);
        }
        return 0;
    }

    private String buildWordsPrompt(CefrLevel level, CefrLevel nextLevel, List<GeneratedWord> accepted,
                                    List<String> excluded, String mistakesBlock) {
        int atLevel = remainingSlots(level, level, nextLevel, accepted);
        int above = level == nextLevel ? 0 : remainingSlots(nextLevel, level, nextLevel, accepted);
        Set<WordCategory> required = accepted.isEmpty() ? REQUIRED_CATEGORIES : missingCategories(accepted);

        StringBuilder prompt = new StringBuilder()
                .append("Learner's CEFR level: ").append(level).append('\n')
                .append("Return exactly ").append(atLevel + above).append(" items: ")
                .append(atLevel).append(" at level ").append(level);
        if (above > 0) {
            prompt.append(" and ").append(above).append(" at level ").append(nextLevel);
        }
        prompt.append(".\n");
        if (!required.isEmpty()) {
            prompt.append("Required categories (at least one item of each): ")
                    .append(required.stream().map(Enum::name).collect(Collectors.joining(", "))).append(".\n");
        }
        prompt.append("\nLearner's recent mistakes:\n<mistakes>\n").append(mistakesBlock).append("</mistakes>\n")
                .append("\nPreviously given words and phrases (never return these):\n<previous_words>\n")
                .append(excluded.isEmpty() ? "none" : clean(String.join("; ", excluded)))
                .append("\n</previous_words>");
        return prompt.toString();
    }

    private String mistakesBlock(Long userId) {
        List<Mistake> mistakes = mistakeRepository.findTop20ByUserIdOrderByCreatedAtDescIdDesc(userId);
        if (mistakes.isEmpty()) {
            return "none yet\n";
        }
        StringBuilder block = new StringBuilder();
        for (Mistake m : mistakes) {
            block.append("- [").append(m.getType()).append("] \"").append(clean(m.getOriginalText()))
                    .append("\" -> \"").append(clean(m.getCorrectedText())).append("\"\n");
        }
        return block.toString();
    }

    private DailyWordsTodayResponse saveTodayWords(Long userId, LocalDate today, List<GeneratedWord> generated) {
        User user = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));

        // A concurrent request may have saved today's words while this one was waiting for the AI
        List<UserDailyWord> existing = userDailyWordRepository.findByUserIdAndAssignedDateOrderByIdAsc(userId, today);
        if (!existing.isEmpty()) {
            log.info("Daily words for user {} on {} were already created by a concurrent request; discarding this batch",
                    userId, today);
            return toTodayResponse(today, existing);
        }

        List<UserDailyWord> created = userDailyWordRepository.saveAll(generated.stream()
                .map(g -> UserDailyWord.builder()
                        .user(user)
                        .word(findOrCreateWord(g))
                        .assignedDate(today)
                        .build())
                .toList());
        return toTodayResponse(today, created);
    }

    // Reuses an existing Word row with the same text (case-insensitive), otherwise creates one
    private Word findOrCreateWord(GeneratedWord generated) {
        return wordRepository.findFirstByWordIgnoreCaseOrderByIdAsc(generated.word())
                .orElseGet(() -> wordRepository.save(Word.builder()
                        .word(generated.word())
                        .meaning(generated.meaning())
                        .exampleSentence(generated.exampleSentence())
                        .level(generated.level())
                        .category(generated.category())
                        .build()));
    }

    // ---- practice ----

    private WordPracticeResponse savePractice(Long userId, Long dailyWordId, String sentence, SentenceCheckResult check) {
        // Re-check under a row lock: the word may have been learned by another request during the AI call
        UserDailyWord dailyWord = userDailyWordRepository.findByIdAndUserIdForUpdate(dailyWordId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Daily word not found"));
        ensureCanPractice(dailyWord);

        // Derived from the issues list, so "correct" can never contradict the AI's own findings
        boolean correct = check.isCorrect();
        if (correct) {
            dailyWord.setStatus(DailyWordStatus.LEARNED);
            dailyWord.setUserSentence(sentence);
            dailyWord.setLearnedAt(LocalDateTime.now(clock));
            streakService.recordActivity(dailyWord.getUser());
        } else {
            User user = dailyWord.getUser();
            mistakeRepository.saveAll(check.issues().stream()
                    .filter(m -> m != null && m.isComplete())
                    .limit(MAX_MISTAKES_SAVED)
                    .map(m -> toMistake(user, m))
                    .toList());
        }

        String corrected = correct || check.correctedSentence() == null || check.correctedSentence().isBlank()
                ? null
                : check.correctedSentence().trim();
        return new WordPracticeResponse(correct, check.feedback().trim(), corrected, dailyWord.getStatus());
    }

    private void ensureCanPractice(UserDailyWord dailyWord) {
        if (dailyWord.getStatus() == DailyWordStatus.LEARNED) {
            throw new ConflictException("You have already learned this word");
        }
        if (!dailyWord.getAssignedDate().equals(LocalDate.now(clock))) {
            throw new ConflictException("You can only practise today's words");
        }
    }

    private String buildPracticePrompt(Word word, String sentence) {
        return "Target word or phrase: \"" + word.getWord() + "\"\n"
                + "Stored meaning (a hint only; any other standard meaning is also correct): " + word.getMeaning() + "\n\n"
                + "<sentence>\n" + clean(sentence) + "\n</sentence>";
    }

    private Mistake toMistake(User user, AiMistake m) {
        return Mistake.builder()
                .user(user)
                .type(m.type())
                .originalText(m.originalText().trim())
                .correctedText(m.correctedText().trim())
                .explanation(m.explanation() == null ? null : m.explanation().trim())
                .build();
    }

    // ---- helpers ----

    private static Set<WordCategory> missingCategories(List<GeneratedWord> words) {
        Set<WordCategory> missing = EnumSet.copyOf(REQUIRED_CATEGORIES);
        words.forEach(w -> missing.remove(w.category()));
        return missing;
    }

    private static CefrLevel nextLevel(CefrLevel level) {
        CefrLevel[] levels = CefrLevel.values();
        return levels[Math.min(level.ordinal() + 1, levels.length - 1)];
    }

    private static GeneratedWord trimmed(GeneratedWord w) {
        return new GeneratedWord(w.word().trim(), w.meaning().trim(), w.exampleSentence().trim(), w.level(), w.category());
    }

    private static String key(String word) {
        return word.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    // Removes our prompt delimiter tags and line breaks from user-derived text
    private static String clean(String text) {
        return text == null ? "" : PROMPT_TAGS.matcher(text).replaceAll("").replaceAll("[\\r\\n]+", " ").trim();
    }

    private DailyWordsTodayResponse toTodayResponse(LocalDate today, List<UserDailyWord> words) {
        return new DailyWordsTodayResponse(today, words.stream().map(DailyWordResponse::from).toList());
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
    }
}
