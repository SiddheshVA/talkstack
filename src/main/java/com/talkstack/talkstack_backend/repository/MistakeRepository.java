package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.Mistake;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MistakeRepository extends JpaRepository<Mistake, Long> {

    List<Mistake> findTop20ByUserIdOrderByCreatedAtDescIdDesc(Long userId);

    List<Mistake> findBySessionIdOrderByIdAsc(Long sessionId);
}
