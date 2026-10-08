package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.UserDailyWord;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserDailyWordRepository extends JpaRepository<UserDailyWord, Long> {
}
