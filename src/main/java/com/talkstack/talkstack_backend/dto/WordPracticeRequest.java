package com.talkstack.talkstack_backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record WordPracticeRequest(
        @NotBlank(message = "Sentence is required")
        @Size(max = 300, message = "Sentence must be at most 300 characters")
        @Pattern(regexp = "\\s*\\S+(\\s+\\S+){4,}\\s*", message = "Sentence must have at least 5 words")
        String sentence
) {
}
