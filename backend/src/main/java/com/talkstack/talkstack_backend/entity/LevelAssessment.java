package com.talkstack.talkstack_backend.entity;

import com.talkstack.talkstack_backend.entity.converter.StringListJsonConverter;
import com.talkstack.talkstack_backend.entity.enums.AiProvider;
import com.talkstack.talkstack_backend.entity.enums.AssessmentType;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.List;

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

    // Stored as a JSON array in a TEXT column
    @Convert(converter = StringListJsonConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> strengths;

    // Stored as a JSON array in a TEXT column
    @Convert(converter = StringListJsonConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> weaknesses;

    @Column(columnDefinition = "TEXT")
    private String summary;

    // Which LLM graded this assessment; null for assessments saved before it was tracked
    @Enumerated(EnumType.STRING)
    private AiProvider provider;

    // The exact model that graded it, e.g. openai/gpt-oss-120b
    private String gradingModel;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime assessedAt;
}
