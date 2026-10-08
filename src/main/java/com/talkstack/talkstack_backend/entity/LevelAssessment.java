package com.talkstack.talkstack_backend.entity;

import com.talkstack.talkstack_backend.entity.enums.AssessmentType;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "level_assessments")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LevelAssessment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private CefrLevel level;

    private Double fluencyScore;

    private Double grammarScore;

    private Double vocabularyScore;

    private Double pronunciationScore;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AssessmentType type;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime assessedAt;
}
