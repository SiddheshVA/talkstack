package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.Word;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface WordRepository extends JpaRepository<Word, Long> {

    // "First" so a rare duplicate row (two users creating the same new word at once) cannot break the lookup
    Optional<Word> findFirstByWordIgnoreCaseOrderByIdAsc(String word);
}
