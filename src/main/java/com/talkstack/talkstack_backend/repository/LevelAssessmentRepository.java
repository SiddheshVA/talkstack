package com.talkstack.talkstack_backend.repository;

import com.talkstack.talkstack_backend.entity.LevelAssessment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LevelAssessmentRepository extends JpaRepository<LevelAssessment, Long> {

    boolean existsByUserId(Long userId);

    List<LevelAssessment> findByUserIdOrderByAssessedAtDescIdDesc(Long userId);
}
