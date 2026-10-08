package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.ai.AiChatService;
import com.talkstack.talkstack_backend.ai.AiEntityReply;
import com.talkstack.talkstack_backend.ai.LevelAssessmentResult;
import com.talkstack.talkstack_backend.ai.SystemPrompts;
import com.talkstack.talkstack_backend.dto.LevelAssessmentResponse;
import com.talkstack.talkstack_backend.dto.LevelTestResultResponse;
import com.talkstack.talkstack_backend.dto.LevelTestStartResponse;
import com.talkstack.talkstack_backend.dto.LevelTestSubmitRequest;
import com.talkstack.talkstack_backend.entity.LevelAssessment;
import com.talkstack.talkstack_backend.entity.Mistake;
import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.SessionMessage;
import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.enums.AssessmentType;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import com.talkstack.talkstack_backend.exception.ConflictException;
import com.talkstack.talkstack_backend.exception.InvalidRequestException;
import com.talkstack.talkstack_backend.exception.ResourceNotFoundException;
import com.talkstack.talkstack_backend.repository.LevelAssessmentRepository;
import com.talkstack.talkstack_backend.repository.MistakeRepository;
import com.talkstack.talkstack_backend.repository.PracticeSessionRepository;
import com.talkstack.talkstack_backend.repository.SessionMessageRepository;
import com.talkstack.talkstack_backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Pattern;
import java.util.stream.IntStream;

@Slf4j
@Service
@RequiredArgsConstructor
public class LevelTestService {

    private static final int MAX_MISTAKES = 5;
    private static final Pattern ANSWER_TAGS = Pattern.compile("(?i)</?answers>");

    private final UserRepository userRepository;
    private final PracticeSessionRepository practiceSessionRepository;
    private final SessionMessageRepository sessionMessageRepository;
    private final LevelAssessmentRepository levelAssessmentRepository;
    private final MistakeRepository mistakeRepository;
    private final AiChatService aiChatService;
    private final TransactionTemplate transactionTemplate;

    @Transactional
    public LevelTestStartResponse start(String email) {
        User user = findUser(email);
        PracticeSession session = practiceSessionRepository.save(PracticeSession.builder()
                .user(user)
                .mode(SessionMode.LEVEL_TEST)
                .topic("Level test")
                .startedAt(LocalDateTime.now())
                .build());

        List<LevelTestStartResponse.Question> questions = IntStream.rangeClosed(1, LevelTestQuestions.COUNT)
                .mapToObj(i -> new LevelTestStartResponse.Question(i, LevelTestQuestions.get(i)))
                .toList();
        return new LevelTestStartResponse(session.getId(), questions);
    }

    /**
     * Validates the session, makes one AI call (outside any transaction, since it can take seconds),
     * then saves everything in a single transaction.
     */
    public LevelTestResultResponse submit(String email, Long sessionId, LevelTestSubmitRequest request) {
        User user = findUser(email);
        List<LevelTestSubmitRequest.Answer> answers = sortAndCheckAnswers(request.answers());

        PracticeSession session = findLevelTestSession(sessionId, user.getId(), false);
        ensureNotCompleted(session);

        AiEntityReply<LevelAssessmentResult> reply = aiChatService.scoreForEntity(
                SystemPrompts.LEVEL_ASSESSMENT,
                buildAssessmentPrompt(answers),
                LevelAssessmentResult.class,
                LevelAssessmentResult::isComplete);
        log.info("Level test session {} assessed as {} by {}", sessionId, reply.value().level(), reply.provider());

        return transactionTemplate.execute(status -> saveResult(user.getId(), sessionId, answers, reply));
    }

    @Transactional(readOnly = true)
    public List<LevelAssessmentResponse> history(String email) {
        User user = findUser(email);
        return levelAssessmentRepository.findByUserIdOrderByAssessedAtDescIdDesc(user.getId()).stream()
                .map(LevelAssessmentResponse::from)
                .toList();
    }

    private LevelTestResultResponse saveResult(Long userId, Long sessionId,
                                               List<LevelTestSubmitRequest.Answer> answers,
                                               AiEntityReply<LevelAssessmentResult> reply) {
        // Re-check under a row lock: another submit may have completed the session during the AI call
        PracticeSession session = findLevelTestSession(sessionId, userId, true);
        ensureNotCompleted(session);
        User user = session.getUser();
        LevelAssessmentResult result = reply.value();
        List<String> strengths = cleanItems(result.strengths());
        List<String> weaknesses = cleanItems(result.weaknesses());
        String summary = result.summary().trim();

        List<SessionMessage> messages = new ArrayList<>();
        for (LevelTestSubmitRequest.Answer answer : answers) {
            messages.add(message(session, MessageSender.AI, LevelTestQuestions.get(answer.questionIndex())));
            messages.add(message(session, MessageSender.USER, answer.answer().trim()));
        }
        sessionMessageRepository.saveAll(messages);

        AssessmentType type = levelAssessmentRepository.existsByUserId(userId)
                ? AssessmentType.WEEKLY
                : AssessmentType.INITIAL;
        LevelAssessment assessment = levelAssessmentRepository.save(LevelAssessment.builder()
                .user(user)
                .level(result.level())
                .fluencyScore(result.fluencyScore())
                .grammarScore(result.grammarScore())
                .vocabularyScore(result.vocabularyScore())
                .pronunciationScore(null) // cannot be judged from text
                .type(type)
                .strengths(strengths)
                .weaknesses(weaknesses)
                .summary(summary)
                .provider(reply.provider())
                .build());

        List<LevelAssessmentResult.AssessedMistake> aiMistakes = validMistakes(result.mistakes());
        mistakeRepository.saveAll(aiMistakes.stream()
                .map(m -> Mistake.builder()
                        .user(user)
                        .session(session)
                        .type(m.type())
                        .originalText(m.originalText().trim())
                        .correctedText(m.correctedText().trim())
                        .explanation(m.explanation() == null ? null : m.explanation().trim())
                        .build())
                .toList());

        user.setCurrentLevel(result.level());

        LocalDateTime endedAt = LocalDateTime.now();
        session.setEndedAt(endedAt);
        session.setDurationSeconds((int) Duration.between(session.getStartedAt(), endedAt).toSeconds());
        session.setFluencyScore(result.fluencyScore());
        session.setGrammarScore(result.grammarScore());

        return new LevelTestResultResponse(
                assessment.getId(),
                result.level(),
                type,
                new LevelTestResultResponse.Scores(
                        result.fluencyScore(), result.grammarScore(), result.vocabularyScore(), null),
                strengths,
                weaknesses,
                summary,
                aiMistakes.stream()
                        .map(m -> new LevelTestResultResponse.MistakeItem(
                                m.type(), m.originalText(), m.correctedText(), m.explanation()))
                        .toList());
    }

    private List<LevelTestSubmitRequest.Answer> sortAndCheckAnswers(List<LevelTestSubmitRequest.Answer> answers) {
        List<LevelTestSubmitRequest.Answer> sorted = answers.stream()
                .sorted(Comparator.comparing(LevelTestSubmitRequest.Answer::questionIndex))
                .toList();
        for (int i = 0; i < sorted.size(); i++) {
            if (sorted.get(i).questionIndex() != i + 1) {
                throw new InvalidRequestException("Each question index from 1 to 5 must be answered exactly once");
            }
        }
        return sorted;
    }

    private String buildAssessmentPrompt(List<LevelTestSubmitRequest.Answer> answers) {
        StringBuilder prompt = new StringBuilder("Assess the candidate's answers below.\n\n<answers>\n");
        for (LevelTestSubmitRequest.Answer answer : answers) {
            // Strip the delimiter tags so an answer cannot close the block early
            String text = ANSWER_TAGS.matcher(answer.answer().trim()).replaceAll("");
            prompt.append("Question ").append(answer.questionIndex()).append(": ")
                    .append(LevelTestQuestions.get(answer.questionIndex())).append('\n')
                    .append("Answer ").append(answer.questionIndex()).append(": ")
                    .append(text).append("\n\n");
        }
        return prompt.append("</answers>").toString();
    }

    // Drops incomplete mistakes the AI may return and keeps at most MAX_MISTAKES
    private List<LevelAssessmentResult.AssessedMistake> validMistakes(List<LevelAssessmentResult.AssessedMistake> mistakes) {
        if (mistakes == null) {
            return List.of();
        }
        return mistakes.stream()
                .filter(m -> m != null && m.type() != null
                        && m.originalText() != null && !m.originalText().isBlank()
                        && m.correctedText() != null && !m.correctedText().isBlank())
                .limit(MAX_MISTAKES)
                .toList();
    }

    private PracticeSession findLevelTestSession(Long sessionId, Long userId, boolean lock) {
        // Sessions of other users are reported as not found so their existence is not revealed
        return (lock
                ? practiceSessionRepository.findByIdAndUserIdForUpdate(sessionId, userId)
                : practiceSessionRepository.findByIdAndUserId(sessionId, userId))
                .filter(s -> s.getMode() == SessionMode.LEVEL_TEST)
                .orElseThrow(() -> new ResourceNotFoundException("Level test session not found"));
    }

    private void ensureNotCompleted(PracticeSession session) {
        if (session.getEndedAt() != null) {
            throw new ConflictException("This level test has already been submitted");
        }
    }

    private SessionMessage message(PracticeSession session, MessageSender sender, String text) {
        return SessionMessage.builder()
                .session(session)
                .sender(sender)
                .text(text)
                .build();
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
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
}
