package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.SessionMessage;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SessionMessageRepository extends JpaRepository<SessionMessage, Long> {

    List<SessionMessage> findBySessionIdOrderByIdAsc(Long sessionId);

    // Most recent first; reverse for chronological order
    List<SessionMessage> findTop10BySessionIdOrderByIdDesc(Long sessionId);

    List<SessionMessage> findBySessionIdAndSenderOrderByIdAsc(Long sessionId, MessageSender sender);

    long countBySessionIdAndSender(Long sessionId, MessageSender sender);
}
