package com.talkstack.talkstack_backend.entity;

import com.talkstack.talkstack_backend.entity.converter.StringListJsonConverter;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.service.TextAnalysis;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;
import java.util.List;

@Entity
@Table(name = "session_messages")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SessionMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "session_id", nullable = false)
    private PracticeSession session;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MessageSender sender;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String text;

    // Seconds the user spoke for this message (voice input only), used for words per minute
    private Integer speakingSeconds;

    // On USER messages: filler words found in the text (TextAnalysis), set when saved and backfilled for
    // older rows. The count is summed in SQL by the dashboard; the words feed "top filler words"
    private Integer fillerWordCount;

    @Convert(converter = StringListJsonConverter.class)
    @Column(columnDefinition = "TEXT")
    private List<String> fillerWords;

    /** Sets the filler fields from the text (USER messages only). */
    public SessionMessage withFillerWords() {
        if (sender == MessageSender.USER && text != null) {
            fillerWords = TextAnalysis.findFillerWords(text);
            fillerWordCount = fillerWords.size();
        }
        return this;
    }

    // ---- interview messages only ----

    // On AI messages: whether this question is a follow-up (null for greetings and closing remarks)
    private Boolean followUp;

    // On USER messages: evaluation of the answer (0-10)
    private Integer contentScore;

    @Column(columnDefinition = "TEXT")
    private String contentFeedback;

    @Column(columnDefinition = "TEXT")
    private String communicationFeedback;

    @Column(columnDefinition = "TEXT")
    private String improvedAnswer;

    // On evaluated USER messages: the exact model that evaluated the answer
    private String evaluationModel;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
