package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.enums.InterviewDifficulty;
import com.talkstack.talkstack_backend.entity.enums.InterviewMode;
import com.talkstack.talkstack_backend.entity.enums.RoundType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record InterviewStartRequest(
        // Must be one of InterviewRoles.ALL (checked in the service)
        @NotBlank(message = "Role is required")
        String role,

        @NotNull(message = "roundType is required (HR, TECHNICAL or PROJECT)")
        RoundType roundType,

        @NotNull(message = "difficulty is required (FRESHER, JUNIOR or MID)")
        InterviewDifficulty difficulty,

        @NotNull(message = "mode is required (PRACTICE or MOCK)")
        InterviewMode mode,

        // Main questions; defaults to 5
        @Min(value = 3, message = "questionCount must be between 3 and 8")
        @Max(value = 8, message = "questionCount must be between 3 and 8")
        Integer questionCount,

        // Used in the PROJECT round
        @Size(max = 1000, message = "projectContext must be at most 1000 characters")
        String projectContext
) {
}
