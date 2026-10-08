package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.PracticeSession;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PracticeSessionRepository extends JpaRepository<PracticeSession, Long> {
}
