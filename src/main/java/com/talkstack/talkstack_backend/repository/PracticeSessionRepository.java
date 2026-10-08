package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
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
}
