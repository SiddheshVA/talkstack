package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface PracticeSessionRepository extends JpaRepository<PracticeSession, Long>,
        JpaSpecificationExecutor<PracticeSession> {

    Optional<PracticeSession> findByIdAndUserId(Long id, Long userId);

    // Row lock so two concurrent submits of the same session cannot both complete it
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from PracticeSession s where s.id = :id and s.user.id = :userId")
    Optional<PracticeSession> findByIdAndUserIdForUpdate(@Param("id") Long id, @Param("userId") Long userId);

    Page<PracticeSession> findByUserIdAndMode(Long userId, SessionMode mode, Pageable pageable);

    /**
     * Active sessions of the given modes whose last message (or start, if none) is before {@code cutoff}:
     * id, user id, mode, last activity. Oldest first.
     */
    @Query("""
            select s.id, s.user.id, s.mode,
                   coalesce((select max(m.createdAt) from SessionMessage m where m.session = s), s.startedAt)
            from PracticeSession s
            where s.endedAt is null and s.mode in :modes
              and coalesce((select max(m2.createdAt) from SessionMessage m2 where m2.session = s), s.startedAt) < :cutoff
            order by s.startedAt asc, s.id asc""")
    List<Object[]> findInactive(@Param("modes") List<SessionMode> modes, @Param("cutoff") LocalDateTime cutoff, Pageable pageable);

    /** Closes level tests that were started before {@code cutoff} and never submitted. */
    @Modifying(clearAutomatically = true)
    @Query("update PracticeSession s set s.endedAt = :now, s.durationSeconds = 0, s.autoClosed = true "
            + "where s.mode = :mode and s.endedAt is null and s.startedAt < :cutoff")
    int closeStaleSessions(@Param("mode") SessionMode mode, @Param("cutoff") LocalDateTime cutoff, @Param("now") LocalDateTime now);

    // Session and its user in one query, scoped to the authenticated user's email
    @Query("select s from PracticeSession s join fetch s.user u where s.id = :id and u.email = :email")
    Optional<PracticeSession> findWithUserByIdAndUserEmail(@Param("id") Long id, @Param("email") String email);

    /**
     * Counts one more user message if the session is still active and under the limit. A single
     * statement replaces lock + re-check + update: it row-locks the session until commit, and
     * returns 0 if the session ended, hit the limit or is not this user's conversation.
     */
    @Modifying(clearAutomatically = true) // later reads in the same transaction see the new state
    @Query("update PracticeSession s set s.userMessageCount = s.userMessageCount + 1 "
            + "where s.id = :id and s.user.id = :userId and s.mode = :mode "
            + "and s.endedAt is null and s.userMessageCount < :maxMessages")
    int incrementUserMessageCountIfActive(@Param("id") Long id, @Param("userId") Long userId,
                                          @Param("mode") SessionMode mode, @Param("maxMessages") int maxMessages);

    /**
     * Records an interview answer as a compare-and-set: it only applies if the session is still active,
     * under the message limit and still in the state the answer was evaluated against (same main-question
     * count and pending-question type). Returns 0 otherwise, e.g. when another answer was saved first.
     */
    @Modifying(clearAutomatically = true) // later reads in the same transaction see the new state
    @Query("update PracticeSession s set s.userMessageCount = s.userMessageCount + 1, "
            + "s.mainQuestionsAnswered = :newMainAnswered, s.lastQuestionFollowUp = :nextIsFollowUp, "
            + "s.followUpsInRow = :followUpsInRow "
            + "where s.id = :id and s.user.id = :userId and s.mode = :mode and s.endedAt is null "
            + "and s.userMessageCount < :maxMessages and s.mainQuestionsAnswered = :expectedMainAnswered "
            + "and s.lastQuestionFollowUp = :expectedPendingFollowUp")
    int recordInterviewAnswer(@Param("id") Long id, @Param("userId") Long userId, @Param("mode") SessionMode mode,
                              @Param("maxMessages") int maxMessages,
                              @Param("expectedMainAnswered") int expectedMainAnswered,
                              @Param("expectedPendingFollowUp") boolean expectedPendingFollowUp,
                              @Param("newMainAnswered") int newMainAnswered,
                              @Param("nextIsFollowUp") boolean nextIsFollowUp,
                              @Param("followUpsInRow") int followUpsInRow);
}
