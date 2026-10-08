package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, Long> {
}
