package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface PracticeSessionRepository extends JpaRepository<PracticeSession, Long> {

    Optional<PracticeSession> findByIdAndUserId(Long id, Long userId);

    // Row lock so two concurrent submits of the same session cannot both complete it
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from PracticeSession s where s.id = :id and s.user.id = :userId")
    Optional<PracticeSession> findByIdAndUserIdForUpdate(@Param("id") Long id, @Param("userId") Long userId);

    Page<PracticeSession> findByUserIdAndMode(Long userId, SessionMode mode, Pageable pageable);

    // Session and its user in one query, scoped to the authenticated user's email
    @Query("select s from PracticeSession s join fetch s.user u where s.id = :id and u.email = :email")
    Optional<PracticeSession> findWithUserByIdAndUserEmail(@Param("id") Long id, @Param("email") String email);

    /**
     * Counts one more user message if the session is still active and under the limit. A single
     * statement replaces lock + re-check + update: it row-locks the session until commit, and
     * returns 0 if the session ended, hit the limit or is not this user's conversation.
     */
    @Modifying
    @Query("update PracticeSession s set s.userMessageCount = s.userMessageCount + 1 "
            + "where s.id = :id and s.user.id = :userId and s.mode = :mode "
            + "and s.endedAt is null and s.userMessageCount < :maxMessages")
    int incrementUserMessageCountIfActive(@Param("id") Long id, @Param("userId") Long userId,
                                          @Param("mode") SessionMode mode, @Param("maxMessages") int maxMessages);
}
