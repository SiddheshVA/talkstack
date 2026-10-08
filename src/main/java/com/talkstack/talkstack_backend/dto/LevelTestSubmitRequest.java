package com.talkstack.talkstack_backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record LevelTestSubmitRequest(
        @NotNull(message = "Answers are required")
        @Size(min = 5, max = 5, message = "All 5 answers are required")
        List<@NotNull @Valid Answer> answers
) {
    public record Answer(
            @NotNull(message = "Question index is required")
            @Min(value = 1, message = "Question index must be between 1 and 5")
            @Max(value = 5, message = "Question index must be between 1 and 5")
            Integer questionIndex,

            @NotBlank(message = "Answer is required")
            @Size(min = 20, max = 2000, message = "Answer must be between 20 and 2000 characters")
            String answer
    ) {
    }
}
