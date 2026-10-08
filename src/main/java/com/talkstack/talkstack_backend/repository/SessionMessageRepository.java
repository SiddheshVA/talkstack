package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.SessionMessage;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SessionMessageRepository extends JpaRepository<SessionMessage, Long> {
}
