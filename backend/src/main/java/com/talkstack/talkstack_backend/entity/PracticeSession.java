package com.talkstack.talkstack_backend.entity;

import com.talkstack.talkstack_backend.entity.converter.StringListJsonConverter;
import com.talkstack.talkstack_backend.entity.enums.AiProvider;
import com.talkstack.talkstack_backend.entity.enums.InterviewDifficulty;
import com.talkstack.talkstack_backend.entity.enums.InterviewMode;
import com.talkstack.talkstack_backend.entity.enums.RoundType;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.List;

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

    // Number of USER messages, kept on the session so a conversation turn needs no count query.
    // The DB default fills existing rows when the column is added.
    @Builder.Default
    @Column(nullable = false, columnDefinition = "integer not null default 0")
    private int userMessageCount = 0;

    private Double vocabularyScore;

    @Column(columnDefinition = "TEXT")
    private String summary;

    // Stored as a JSON array in a TEXT column
    @Convert(converter = StringListJsonConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> strengths;

    // Stored as a JSON array in a TEXT column
    @Convert(converter = StringListJsonConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> weaknesses;

    // Which LLM scored the session; null if it was not scored
    @Enumerated(EnumType.STRING)
    private AiProvider scoringProvider;

    // The exact model that scored the session, e.g. openai/gpt-oss-120b
    private String scoringModel;

    // Closed by the abandoned-session job rather than by the user. Unscored auto-closed sessions are left
    // out of the dashboard session counts
    @Builder.Default
    @Column(nullable = false, columnDefinition = "boolean not null default false")
    private boolean autoClosed = false;

    // ---- interview sessions only ----

    @Enumerated(EnumType.STRING)
    private InterviewDifficulty interviewDifficulty;

    @Enumerated(EnumType.STRING)
    private InterviewMode interviewMode;

    // Number of main questions (follow-ups do not count)
    private Integer questionCount;

    @Column(columnDefinition = "TEXT")
    private String projectContext;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "integer not null default 0")
    private int mainQuestionsAnswered = 0;

    // Whether the question waiting for an answer is a follow-up
    @Builder.Default
    @Column(nullable = false, columnDefinition = "boolean not null default false")
    private boolean lastQuestionFollowUp = false;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "integer not null default 0")
    private int followUpsInRow = 0;

    // Top improvement tips from the final scoring, stored as a JSON array in a TEXT column
    @Convert(converter = StringListJsonConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> improvementTips;
}
