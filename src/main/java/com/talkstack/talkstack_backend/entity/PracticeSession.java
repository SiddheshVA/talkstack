package com.talkstack.talkstack_backend.entity;

import com.talkstack.talkstack_backend.entity.enums.RoundType;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "practice_sessions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PracticeSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SessionMode mode;

    private String topic;

    private String interviewRole;

    // Only set for INTERVIEW sessions
    @Enumerated(EnumType.STRING)
    private RoundType roundType;

    private LocalDateTime startedAt;

    private LocalDateTime endedAt;

    private Integer durationSeconds;

    private Double fluencyScore;

    private Double grammarScore;

    private Double pronunciationScore;

    private Double contentScore;

    private Double wordsPerMinute;

    private Integer fillerWordCount;
}
