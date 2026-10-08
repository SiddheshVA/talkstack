package com.talkstack.talkstack_backend.entity;

import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    private CefrLevel currentLevel;

    private String targetRole;

    @Builder.Default
    @Column(nullable = false)
    private int currentStreak = 0;

    // Best streak ever, maintained by StreakService. The DB default fills existing rows when the column is added
    @Builder.Default
    @Column(nullable = false, columnDefinition = "integer not null default 0")
    private int longestStreak = 0;

    private LocalDate lastActiveDate;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
