package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.Mistake;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MistakeRepository extends JpaRepository<Mistake, Long> {
}
