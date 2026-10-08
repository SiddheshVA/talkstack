package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.SessionMessage;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface SessionMessageRepository extends JpaRepository<SessionMessage, Long> {

    List<SessionMessage> findBySessionIdOrderByIdAsc(Long sessionId);

    // Most recent first; reverse for chronological order
    List<SessionMessage> findTop10BySessionIdOrderByIdDesc(Long sessionId);

    List<SessionMessage> findBySessionIdAndSenderOrderByIdAsc(Long sessionId, MessageSender sender);

    long countBySessionIdAndSender(Long sessionId, MessageSender sender);

    // Batches for the filler word backfill
    List<SessionMessage> findTop500BySenderAndFillerWordCountIsNullOrderByIdAsc(MessageSender sender);

    // Last message time per session, for the abandoned-session job
    @Query("select max(m.createdAt) from SessionMessage m where m.session.id = :sessionId")
    LocalDateTime lastMessageAt(@Param("sessionId") Long sessionId);
}
