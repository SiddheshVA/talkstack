package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.ai.AiChatService;
import com.talkstack.talkstack_backend.ai.AiEntityReply;
import com.talkstack.talkstack_backend.ai.AiMistake;
import com.talkstack.talkstack_backend.ai.InterviewOpeningResult;
import com.talkstack.talkstack_backend.ai.InterviewScoreResult;
import com.talkstack.talkstack_backend.ai.InterviewTurnResult;
import com.talkstack.talkstack_backend.ai.SystemPrompts;
import com.talkstack.talkstack_backend.dto.AnswerEvaluation;
import com.talkstack.talkstack_backend.dto.ConversationDetailResponse;
import com.talkstack.talkstack_backend.dto.CorrectionItem;
import com.talkstack.talkstack_backend.dto.InterviewAnswerRequest;
import com.talkstack.talkstack_backend.dto.InterviewAnswerResponse;
import com.talkstack.talkstack_backend.dto.InterviewAnswerReview;
import com.talkstack.talkstack_backend.dto.InterviewDetailResponse;
import com.talkstack.talkstack_backend.dto.InterviewEndResponse;
import com.talkstack.talkstack_backend.dto.InterviewListItem;
import com.talkstack.talkstack_backend.dto.InterviewStartRequest;
import com.talkstack.talkstack_backend.dto.InterviewStartResponse;
import com.talkstack.talkstack_backend.dto.InterviewSummaryResponse;
import com.talkstack.talkstack_backend.dto.PageResponse;
import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.SessionMessage;
import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.InterviewMode;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.entity.enums.RoundType;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import com.talkstack.talkstack_backend.exception.ConflictException;
import com.talkstack.talkstack_backend.exception.InvalidRequestException;
import com.talkstack.talkstack_backend.repository.MistakeRepository;
import com.talkstack.talkstack_backend.repository.PracticeSessionRepository;
import com.talkstack.talkstack_backend.repository.SessionMessageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.UserMessage;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

import static com.talkstack.talkstack_backend.service.PracticeTurnSupport.MAX_USER_MESSAGES;

/**
 * Interview practice. Shares turn logic with conversations through PracticeTurnSupport. Interview progress
 * (main questions answered, whether the pending question is a follow-up) is decided by the server, not by
 * the AI, and saved with a compare-and-set UPDATE.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class InterviewService {

    private static final String NOT_FOUND = "Interview not found";
    private static final String ENDED = "This interview has already ended";
    private static final int DEFAULT_QUESTION_COUNT = 5;
    private static final int MAX_FOLLOW_UPS_PER_QUESTION = 2;
    private static final Pattern TRANSCRIPT_TAGS = Pattern.compile("(?i)</?(transcript|project)>");

    private final PracticeSessionRepository practiceSessionRepository;
    private final SessionMessageRepository sessionMessageRepository;
    private final MistakeRepository mistakeRepository;
    private final AiChatService aiChatService;
    private final StreakService streakService;
    private final PracticeTurnSupport turns;
    private final TransactionTemplate transactionTemplate;
    private final Clock clock;

    public InterviewStartResponse start(String email, InterviewStartRequest request) {
        String role = InterviewRoles.find(request.role())
                .orElseThrow(() -> new InvalidRequestException("Unknown role. Choose one of: " + String.join(", ", InterviewRoles.ALL)));
        User user = turns.findUser(email);
        CefrLevel level = turns.requireLevel(user);
        int questionCount = request.questionCount() == null ? DEFAULT_QUESTION_COUNT : request.questionCount();
        String projectContext = request.projectContext() == null || request.projectContext().isBlank()
                ? null
                : TRANSCRIPT_TAGS.matcher(request.projectContext().trim()).replaceAll("");

        PracticeSession draft = PracticeSession.builder()
                .interviewRole(role)
                .roundType(request.roundType())
                .interviewDifficulty(request.difficulty())
                .interviewMode(request.mode())
                .questionCount(questionCount)
                .projectContext(projectContext)
                .build();

        // AI first, so a failed call does not leave an empty session behind
        String note = "This is the start of the interview; there is no answer to evaluate. Return greeting (1-2 short "
                + "sentences that welcome the candidate and mention the role and round) and firstQuestion (main question 1 of "
                + questionCount + ").";
        InterviewOpeningResult opening = aiChatService.interviewForEntity(
                systemPrompt(draft, level, note),
                List.of(new UserMessage(SystemPrompts.INTERVIEW_OPENING_REQUEST)),
                InterviewOpeningResult.class,
                InterviewOpeningResult::isComplete).value();
        String greeting = opening.greeting().trim();
        String firstQuestion = opening.firstQuestion().trim();

        return transactionTemplate.execute(status -> {
            draft.setUser(user);
            draft.setMode(SessionMode.INTERVIEW);
            draft.setTopic(role + " - " + request.roundType() + " round");
            draft.setStartedAt(LocalDateTime.now(clock));
            PracticeSession session = practiceSessionRepository.save(draft);
            sessionMessageRepository.save(turns.message(session, MessageSender.AI, greeting, null));
            SessionMessage question = turns.message(session, MessageSender.AI, firstQuestion, null);
            question.setFollowUp(false);
            sessionMessageRepository.save(question);
            return new InterviewStartResponse(session.getId(), role, session.getRoundType(), session.getInterviewDifficulty(),
                    session.getInterviewMode(), questionCount, greeting, firstQuestion);
        });
    }

    public InterviewAnswerResponse answer(String email, Long sessionId, InterviewAnswerRequest request) {
        PracticeTurnSupport.TurnContext context = turns.loadTurn(email, sessionId, SessionMode.INTERVIEW, NOT_FOUND);
        PracticeSession session = context.session();
        ensureCanAnswer(session);

        // Progress is decided here, not by the AI
        // Answering a main question counts it; answering a follow-up does not
        boolean pendingIsFollowUp = session.isLastQuestionFollowUp();
        int currentMain = pendingIsFollowUp ? session.getMainQuestionsAnswered() : session.getMainQuestionsAnswered() + 1;
        int newMainAnswered = currentMain;
        boolean complete = newMainAnswered >= session.getQuestionCount();
        boolean followUpAllowed = !complete && session.getFollowUpsInRow() < MAX_FOLLOW_UPS_PER_QUESTION;

        String text = request.text().trim();
        List<Message> conversation = new ArrayList<>(turns.toAiMessages(context.history()));
        conversation.add(new UserMessage(text));

        AiEntityReply<InterviewTurnResult> reply = aiChatService.interviewForEntity(
                systemPrompt(session, turns.requireLevel(context.user()),
                        progressNote(session.getQuestionCount(), currentMain, pendingIsFollowUp, complete, followUpAllowed)),
                conversation,
                InterviewTurnResult.class,
                InterviewTurnResult::isComplete);
        InterviewTurnResult result = reply.value();
        boolean nextIsFollowUp = followUpAllowed && Boolean.TRUE.equals(result.followUp());
        int followUpsInRow = nextIsFollowUp ? session.getFollowUpsInRow() + 1 : 0;
        String nextQuestion = result.nextQuestion().trim();
        log.info("Interview {} answer to main question {} scored {}/10 by {}; next: {}", sessionId, currentMain,
                result.evaluation().contentScore(), reply.model(),
                complete ? "closing" : nextIsFollowUp ? "follow-up" : "main question " + (newMainAnswered + 1));

        List<AiMistake> corrections = turns.nonOverlapping(text, result.corrections());
        PracticeTurnSupport.TextChecks checks = turns.analyze(text, context.dailyWords());

        InterviewTurnResult.Evaluation evaluation = result.evaluation();
        SessionMessage answer = turns.message(null, MessageSender.USER, text, request.speakingSeconds());
        answer.setContentScore(evaluation.contentScore());
        answer.setContentFeedback(evaluation.contentFeedback().trim());
        answer.setCommunicationFeedback(trimOrNull(evaluation.communicationFeedback()));
        answer.setImprovedAnswer(evaluation.improvedAnswer().trim());
        answer.setEvaluationModel(reply.model());
        SessionMessage next = turns.message(null, MessageSender.AI, nextQuestion, null);
        next.setFollowUp(complete ? null : nextIsFollowUp);

        Long userId = context.user().getId();
        turns.saveTurn(sessionId, userId,
                // Compare-and-set: only applies if nothing changed since the session was read
                () -> practiceSessionRepository.recordInterviewAnswer(sessionId, userId, SessionMode.INTERVIEW,
                        MAX_USER_MESSAGES, session.getMainQuestionsAnswered(), pendingIsFollowUp,
                        newMainAnswered, nextIsFollowUp, followUpsInRow),
                () -> {
                    ensureCanAnswer(turns.findSession(sessionId, userId, SessionMode.INTERVIEW, false, NOT_FOUND));
                    throw new ConflictException("Another answer was saved at the same time. Please reload the interview.");
                },
                answer, next, corrections, checks.learnedDailyWordIds());

        boolean practice = session.getInterviewMode() == InterviewMode.PRACTICE;
        return new InterviewAnswerResponse(
                nextQuestion,
                nextIsFollowUp,
                complete,
                newMainAnswered,
                session.getQuestionCount(),
                practice ? AnswerEvaluation.from(answer) : null,
                practice ? corrections.stream().map(CorrectionItem::from).toList() : null,
                practice ? checks.fillerWords() : null,
                practice ? checks.dailyWordsUsed() : null);
    }

    public InterviewEndResponse end(String email, Long sessionId) {
        return finish(sessionId, turns.findUser(email).getId(), LocalDateTime.now(clock), false);
    }

    /**
     * Ends an interview, scoring it if it has user messages. Used by the end endpoint (endedAt = now) and by the
     * abandoned-session job (endedAt = time of the last message, autoClosed = true). The streak counts the date
     * of endedAt.
     */
    public InterviewEndResponse finish(Long sessionId, Long userId, LocalDateTime endedAt, boolean autoClosed) {
        PracticeSession session = turns.findSession(sessionId, userId, SessionMode.INTERVIEW, false, NOT_FOUND);
        turns.ensureActive(session, ENDED);
        List<SessionMessage> messages = sessionMessageRepository.findBySessionIdOrderByIdAsc(sessionId);
        List<SessionMessage> answers = messages.stream().filter(m -> m.getSender() == MessageSender.USER).toList();

        if (answers.isEmpty()) {
            // Nothing to score: just close the session
            return transactionTemplate.execute(status -> {
                PracticeSession locked = turns.findSession(sessionId, userId, SessionMode.INTERVIEW, true, NOT_FOUND);
                turns.ensureActive(locked, ENDED);
                locked.setAutoClosed(autoClosed);
                turns.close(locked, endedAt);
                return new InterviewEndResponse(InterviewSummaryResponse.from(locked), List.of(), List.of(),
                        locked.getUser().getCurrentStreak());
            });
        }

        AiEntityReply<InterviewScoreResult> scored = aiChatService.scoreForEntity(
                SystemPrompts.interviewScoring(session.getInterviewRole(), session.getRoundType().name(),
                        session.getInterviewDifficulty().name()),
                transcriptPrompt(messages),
                InterviewScoreResult.class,
                InterviewScoreResult::isComplete);
        InterviewScoreResult score = scored.value();
        log.info("Interview {} scored by {}", sessionId, scored.model());

        return transactionTemplate.execute(status -> {
            PracticeSession locked = turns.findSession(sessionId, userId, SessionMode.INTERVIEW, true, NOT_FOUND);
            turns.ensureActive(locked, ENDED);

            locked.setContentScore(score.contentScore());
            locked.setFluencyScore(score.fluencyScore());
            locked.setGrammarScore(score.grammarScore());
            locked.setVocabularyScore(score.vocabularyScore());
            locked.setSummary(score.summary().trim());
            locked.setStrengths(PracticeTurnSupport.cleanItems(score.strengths()));
            locked.setWeaknesses(PracticeTurnSupport.cleanItems(score.weaknesses()));
            locked.setImprovementTips(PracticeTurnSupport.cleanItems(score.improvementTips()).stream().limit(3).toList());
            locked.setScoringProvider(scored.provider());
            locked.setScoringModel(scored.model());
            locked.setFillerWordCount(turns.fillerWordCount(answers));
            locked.setWordsPerMinute(turns.wordsPerMinute(answers));
            locked.setAutoClosed(autoClosed);
            turns.close(locked, endedAt);

            User lockedUser = locked.getUser();
            streakService.recordActivity(lockedUser, endedAt.toLocalDate());
            return new InterviewEndResponse(InterviewSummaryResponse.from(locked), reviews(messages),
                    corrections(sessionId), lockedUser.getCurrentStreak());
        });
    }

    @Transactional(readOnly = true)
    public InterviewDetailResponse get(String email, Long sessionId) {
        User user = turns.findUser(email);
        PracticeSession session = turns.findSession(sessionId, user.getId(), SessionMode.INTERVIEW, false, NOT_FOUND);
        List<SessionMessage> messages = sessionMessageRepository.findBySessionIdOrderByIdAsc(sessionId);
        // A MOCK interview keeps its evaluations hidden until it ends
        boolean reveal = session.getInterviewMode() == InterviewMode.PRACTICE || session.getEndedAt() != null;
        return new InterviewDetailResponse(
                InterviewSummaryResponse.from(session),
                messages.stream().map(ConversationDetailResponse.MessageItem::from).toList(),
                reveal ? reviews(messages) : null,
                reveal ? corrections(sessionId) : null);
    }

    @Transactional(readOnly = true)
    public PageResponse<InterviewListItem> list(String email, String role, RoundType roundType, int page, int size) {
        User user = turns.findUser(email);
        Specification<PracticeSession> spec = (root, query, cb) -> cb.and(
                cb.equal(root.get("user").get("id"), user.getId()),
                cb.equal(root.get("mode"), SessionMode.INTERVIEW));
        if (role != null && !role.isBlank()) {
            String canonical = InterviewRoles.find(role)
                    .orElseThrow(() -> new InvalidRequestException("Unknown role. Choose one of: " + String.join(", ", InterviewRoles.ALL)));
            spec = spec.and((root, query, cb) -> cb.equal(root.get("interviewRole"), canonical));
        }
        if (roundType != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("roundType"), roundType));
        }
        return PageResponse.from(practiceSessionRepository.findAll(spec, turns.newestFirst(page, size)), InterviewListItem::from);
    }

    // ---- helpers ----

    private String systemPrompt(PracticeSession session, CefrLevel level, String progressNote) {
        CefrLevel[] levels = CefrLevel.values();
        CefrLevel improvedLevel = levels[Math.min(level.ordinal() + 1, levels.length - 1)];
        return SystemPrompts.interviewer(session.getInterviewRole(), session.getRoundType().name(),
                session.getInterviewDifficulty().name(), InterviewRoles.describe(session.getInterviewDifficulty()),
                level.name(), improvedLevel.name(), session.getProjectContext(), progressNote);
    }

    private static String progressNote(int questionCount, int currentMain, boolean answeredFollowUp,
                                       boolean complete, boolean followUpAllowed) {
        String answered = answeredFollowUp
                ? "a follow-up to main question " + currentMain
                : "main question " + currentMain;
        String note = "There are " + questionCount + " main questions in total. The candidate has just answered "
                + answered + " of " + questionCount + ". ";
        if (complete) {
            return note + "That was the last question, so the interview is complete: set interviewComplete true and "
                    + "followUp false, and make nextQuestion a short, friendly closing remark that thanks the candidate "
                    + "(no question).";
        }
        if (followUpAllowed) {
            return note + "If the answer was vague, incomplete or wrong, ask one follow-up about it (followUp true); "
                    + "otherwise ask main question " + (currentMain + 1) + " (followUp false). interviewComplete is false.";
        }
        return note + "Do not ask another follow-up: ask main question " + (currentMain + 1)
                + " (followUp false). interviewComplete is false.";
    }

    private void ensureCanAnswer(PracticeSession session) {
        turns.ensureActive(session, ENDED);
        if (session.getMainQuestionsAnswered() >= session.getQuestionCount()) {
            throw new ConflictException("All " + session.getQuestionCount()
                    + " questions have been answered. End the interview to see your results.");
        }
        if (session.getUserMessageCount() >= MAX_USER_MESSAGES) {
            throw new ConflictException("This interview has reached " + MAX_USER_MESSAGES
                    + " answers. End it to see your results.");
        }
    }

    // Pairs each answer with the question it answered
    private static List<InterviewAnswerReview> reviews(List<SessionMessage> messages) {
        List<InterviewAnswerReview> reviews = new ArrayList<>();
        SessionMessage lastQuestion = null;
        for (SessionMessage m : messages) {
            if (m.getSender() == MessageSender.AI) {
                lastQuestion = m;
            } else {
                reviews.add(new InterviewAnswerReview(
                        lastQuestion == null ? null : lastQuestion.getText(),
                        lastQuestion != null && Boolean.TRUE.equals(lastQuestion.getFollowUp()),
                        m.getText(),
                        AnswerEvaluation.from(m)));
            }
        }
        return reviews;
    }

    private List<CorrectionItem> corrections(Long sessionId) {
        return mistakeRepository.findBySessionIdOrderByIdAsc(sessionId).stream().map(CorrectionItem::from).toList();
    }

    private static String transcriptPrompt(List<SessionMessage> messages) {
        StringBuilder prompt = new StringBuilder("Score this interview.\n\n<transcript>\n");
        for (SessionMessage m : messages) {
            String text = TRANSCRIPT_TAGS.matcher(m.getText()).replaceAll("").replaceAll("[\\r\\n]+", " ");
            prompt.append(m.getSender() == MessageSender.USER ? "Candidate: " : "Interviewer: ").append(text).append('\n');
        }
        return prompt.append("</transcript>").toString();
    }

    private static String trimOrNull(String text) {
        return text == null || text.isBlank() ? null : text.trim();
    }
}
