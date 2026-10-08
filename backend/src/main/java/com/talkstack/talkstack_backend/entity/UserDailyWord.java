package com.talkstack.talkstack_backend.entity;

import com.talkstack.talkstack_backend.entity.enums.DailyWordStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_daily_words",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_user_daily_words_user_word_date",
                columnNames = {"user_id", "word_id", "assigned_date"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserDailyWord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "word_id", nullable = false)
    private Word word;

    @Column(nullable = false)
    private LocalDate assignedDate;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private DailyWordStatus status = DailyWordStatus.PENDING;

    @Column(columnDefinition = "TEXT")
    private String userSentence;

    private LocalDateTime learnedAt;

    @Builder.Default
    @Column(nullable = false)
    private int timesUsedLater = 0;
}
