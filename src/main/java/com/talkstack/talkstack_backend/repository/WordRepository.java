package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.Word;
import org.springframework.data.jpa.repository.JpaRepository;

public interface WordRepository extends JpaRepository<Word, Long> {
}
