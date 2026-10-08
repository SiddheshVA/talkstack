package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.enums.DailyWordStatus;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Read-only aggregation queries for the dashboard. Session counts leave out sessions the abandoned-session job
 * closed without scores (no user messages, or level tests never submitted).
 * JPQL only (PostgreSQL and H2), grouped in the database
 * where practical; days are bucketed with cast(... as LocalDate). Every query is scoped to one user.
 * A null {@code from} means all time.
 */
@Repository
@RequiredArgsConstructor
public class DashboardQueries {

    private static final List<SessionMode> SPOKEN_MODES = List.of(SessionMode.CONVERSATION, SessionMode.INTERVIEW);

    private final EntityManager entityManager;

    // ---- summary ----

    /** Per mode: count, total seconds, sessions this week, seconds this week, seconds today, completed interviews. */
    public List<Object[]> finishedSessionTotals(Long userId, LocalDateTime todayStart, LocalDateTime weekStart) {
        return entityManager.createQuery("""
                        select s.mode, count(s), coalesce(sum(coalesce(s.durationSeconds, 0)), 0),
                               coalesce(sum(case when s.endedAt >= :weekStart then 1 else 0 end), 0),
                               coalesce(sum(case when s.endedAt >= :weekStart then coalesce(s.durationSeconds, 0) else 0 end), 0),
                               coalesce(sum(case when s.endedAt >= :todayStart then coalesce(s.durationSeconds, 0) else 0 end), 0),
                               coalesce(sum(case when s.mode = :interview and s.mainQuestionsAnswered >= s.questionCount then 1 else 0 end), 0)
                        from PracticeSession s
                        where s.user.id = :userId and s.endedAt is not null and (s.autoClosed = false or s.fluencyScore is not null)
                        group by s.mode""", Object[].class)
                .setParameter("userId", userId)
                .setParameter("weekStart", weekStart)
                .setParameter("todayStart", todayStart)
                .setParameter("interview", SessionMode.INTERVIEW)
                .getResultList();
    }

    public long speakingSeconds(Long userId) {
        return entityManager.createQuery("""
                        select coalesce(sum(m.speakingSeconds), 0) from SessionMessage m
                        where m.session.user.id = :userId and m.sender = :sender""", Number.class)
                .setParameter("userId", userId)
                .setParameter("sender", MessageSender.USER)
                .getSingleResult().longValue();
    }

    /** assigned today, learned today, learned in total. */
    public Object[] dailyWordCounts(Long userId, LocalDate today) {
        return entityManager.createQuery("""
                        select coalesce(sum(case when d.assignedDate = :today then 1 else 0 end), 0),
                               coalesce(sum(case when d.assignedDate = :today and d.status = :learned then 1 else 0 end), 0),
                               coalesce(sum(case when d.status = :learned then 1 else 0 end), 0)
                        from UserDailyWord d where d.user.id = :userId""", Object[].class)
                .setParameter("userId", userId)
                .setParameter("today", today)
                .setParameter("learned", DailyWordStatus.LEARNED)
                .getSingleResult();
    }

    /** Number of scored conversations / interviews finished since {@code since}, and their mean skill score. */
    public Object[] skillScoresSince(Long userId, LocalDateTime since) {
        return entityManager.createQuery("""
                        select count(s), avg((s.fluencyScore + s.grammarScore + s.vocabularyScore) / 3.0)
                        from PracticeSession s
                        where s.user.id = :userId and s.mode in :modes and s.endedAt >= :since
                          and s.fluencyScore is not null and s.grammarScore is not null and s.vocabularyScore is not null""",
                        Object[].class)
                .setParameter("userId", userId)
                .setParameter("modes", SPOKEN_MODES)
                .setParameter("since", since)
                .getSingleResult();
    }

    // ---- progress ----

    /** Per day: sum and count of fluency, grammar, vocabulary; mean interview content score. */
    public List<Object[]> sessionSkillsByDay(Long userId, LocalDate from) {
        return withFrom(entityManager.createQuery("""
                        select cast(s.endedAt as LocalDate),
                               sum(s.fluencyScore), count(s.fluencyScore), sum(s.grammarScore), count(s.grammarScore),
                               sum(s.vocabularyScore), count(s.vocabularyScore),
                               avg(case when s.mode = :interview then s.contentScore end)
                        from PracticeSession s
                        where s.user.id = :userId and s.mode in :modes and s.endedAt is not null
                          and (s.fluencyScore is not null or s.contentScore is not null)""" + since("s.endedAt", from) + """
                        group by cast(s.endedAt as LocalDate)
                        order by cast(s.endedAt as LocalDate)""", Object[].class), from)
                .setParameter("userId", userId)
                .setParameter("modes", SPOKEN_MODES)
                .setParameter("interview", SessionMode.INTERVIEW)
                .getResultList();
    }

    /** Per day: sum and count of fluency, grammar, vocabulary from level assessments. */
    public List<Object[]> assessmentSkillsByDay(Long userId, LocalDate from) {
        return withFrom(entityManager.createQuery("""
                        select cast(a.assessedAt as LocalDate),
                               sum(a.fluencyScore), count(a.fluencyScore), sum(a.grammarScore), count(a.grammarScore),
                               sum(a.vocabularyScore), count(a.vocabularyScore)
                        from LevelAssessment a
                        where a.user.id = :userId""" + since("a.assessedAt", from) + """
                        group by cast(a.assessedAt as LocalDate)
                        order by cast(a.assessedAt as LocalDate)""", Object[].class), from)
                .setParameter("userId", userId)
                .getResultList();
    }

    /** assessedAt, level; oldest first. */
    public List<Object[]> levelHistory(Long userId, LocalDate from) {
        return withFrom(entityManager.createQuery("""
                        select a.assessedAt, a.level from LevelAssessment a
                        where a.user.id = :userId""" + since("a.assessedAt", from) + """
                        order by a.assessedAt, a.id""", Object[].class), from)
                .setParameter("userId", userId)
                .getResultList();
    }

    // ---- mistakes ----

    public List<Object[]> mistakeCountsByType(Long userId, LocalDate from) {
        return withFrom(entityManager.createQuery("""
                        select m.type, count(m) from Mistake m
                        where m.user.id = :userId""" + since("m.createdAt", from) + """
                        group by m.type""", Object[].class), from)
                .setParameter("userId", userId)
                .getResultList();
    }

    /** lower-cased original text, corrected text, type, count, last seen. */
    public List<Object[]> mistakeGroups(Long userId, LocalDate from) {
        return withFrom(entityManager.createQuery("""
                        select lower(trim(m.originalText)), m.correctedText, m.type, count(m), max(m.createdAt)
                        from Mistake m
                        where m.user.id = :userId""" + since("m.createdAt", from) + """
                        group by lower(trim(m.originalText)), m.correctedText, m.type""", Object[].class), from)
                .setParameter("userId", userId)
                .getResultList();
    }

    /** Mistakes made in a session (not daily word practice), per day. */
    public List<Object[]> sessionMistakesByDay(Long userId, LocalDate from) {
        return withFrom(entityManager.createQuery("""
                        select cast(m.createdAt as LocalDate), count(m) from Mistake m
                        where m.user.id = :userId and m.session is not null""" + since("m.createdAt", from) + """
                        group by cast(m.createdAt as LocalDate)""", Object[].class), from)
                .setParameter("userId", userId)
                .getResultList();
    }

    public List<Object[]> finishedSessionsByDay(Long userId, LocalDate from) {
        return withFrom(entityManager.createQuery("""
                        select cast(s.endedAt as LocalDate), count(s) from PracticeSession s
                        where s.user.id = :userId and s.endedAt is not null and (s.autoClosed = false or s.fluencyScore is not null)""" + since("s.endedAt", from) + """
                        group by cast(s.endedAt as LocalDate)""", Object[].class), from)
                .setParameter("userId", userId)
                .getResultList();
    }

    // ---- fluency ----

    /** Per day: finished conversations / interviews, total filler words, mean words per minute (null if none measured). */
    public List<Object[]> fillerSessionsByDay(Long userId, LocalDate from) {
        return withFrom(entityManager.createQuery("""
                        select cast(s.endedAt as LocalDate), count(s), sum(s.fillerWordCount), avg(s.wordsPerMinute)
                        from PracticeSession s
                        where s.user.id = :userId and s.mode in :modes and s.endedAt is not null
                          and s.fillerWordCount is not null""" + since("s.endedAt", from) + """
                        group by cast(s.endedAt as LocalDate)
                        order by cast(s.endedAt as LocalDate)""", Object[].class), from)
                .setParameter("userId", userId)
                .setParameter("modes", SPOKEN_MODES)
                .getResultList();
    }

    /** Per day, voice answers only: filler words and speaking seconds (from the per-message filler counts). */
    public List<Object[]> voiceFillersByDay(Long userId, LocalDate from) {
        return withFrom(entityManager.createQuery("""
                        select cast(m.createdAt as LocalDate), sum(m.fillerWordCount), sum(m.speakingSeconds)
                        from SessionMessage m
                        where m.session.user.id = :userId and m.sender = :sender and m.session.mode in :modes
                          and m.speakingSeconds is not null and m.fillerWordCount is not null""" + since("m.createdAt", from) + """
                        group by cast(m.createdAt as LocalDate)
                        order by cast(m.createdAt as LocalDate)""", Object[].class), from)
                .setParameter("userId", userId)
                .setParameter("sender", MessageSender.USER)
                .setParameter("modes", SPOKEN_MODES)
                .getResultList();
    }

    /** The stored filler word lists of the user's conversation / interview messages that have any. */
    public List<List<String>> fillerWordLists(Long userId, LocalDate from) {
        @SuppressWarnings("unchecked")
        List<List<String>> lists = (List<List<String>>) (List<?>) withFrom(entityManager.createQuery("""
                        select m.fillerWords from SessionMessage m
                        where m.session.user.id = :userId and m.sender = :sender and m.session.mode in :modes
                          and m.fillerWordCount > 0""" + since("m.createdAt", from), List.class), from)
                .setParameter("userId", userId)
                .setParameter("sender", MessageSender.USER)
                .setParameter("modes", SPOKEN_MODES)
                .getResultList();
        return lists;
    }

    // ---- interviews and weak areas ----

    /** group (role or round type), count, mean content score of finished, scored interviews. */
    public List<Object[]> interviewScoresBy(Long userId, String groupBy) {
        String field = switch (groupBy) {
            case "role" -> "s.interviewRole";
            case "roundType" -> "s.roundType";
            default -> throw new IllegalArgumentException(groupBy);
        };
        return entityManager.createQuery("select " + field + ", count(s), avg(s.contentScore) from PracticeSession s "
                        + "where s.user.id = :userId and s.mode = :interview and s.endedAt is not null "
                        + "and s.contentScore is not null group by " + field, Object[].class)
                .setParameter("userId", userId)
                .setParameter("interview", SessionMode.INTERVIEW)
                .getResultList();
    }

    public List<PracticeSession> recentFinishedInterviews(Long userId, int limit) {
        return entityManager.createQuery("""
                        select s from PracticeSession s
                        where s.user.id = :userId and s.mode = :interview and s.endedAt is not null and (s.autoClosed = false or s.fluencyScore is not null)
                        order by s.endedAt desc, s.id desc""", PracticeSession.class)
                .setParameter("userId", userId)
                .setParameter("interview", SessionMode.INTERVIEW)
                .setMaxResults(limit)
                .getResultList();
    }

    public List<PracticeSession> recentSessionsWithWeaknesses(Long userId, int limit) {
        return entityManager.createQuery("""
                        select s from PracticeSession s
                        where s.user.id = :userId and s.mode in :modes and s.endedAt is not null and s.weaknesses is not null
                        order by s.endedAt desc, s.id desc""", PracticeSession.class)
                .setParameter("userId", userId)
                .setParameter("modes", SPOKEN_MODES)
                .setMaxResults(limit)
                .getResultList();
    }

    // ---- helpers ----

    private static String since(String path, LocalDate from) {
        return from == null ? "\n" : "\n  and " + path + " >= :from\n";
    }

    private static <T> TypedQuery<T> withFrom(TypedQuery<T> query, LocalDate from) {
        return from == null ? query : query.setParameter("from", from.atStartOfDay());
    }

    /** Converts a numeric aggregate (Long, Integer, Double...) that may be null. */
    public static long asLong(Object value) {
        return value == null ? 0 : ((Number) value).longValue();
    }

    public static Double asDouble(Object value) {
        return value == null ? null : ((Number) value).doubleValue();
    }
}
