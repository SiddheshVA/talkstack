package com.talkstack.talkstack_backend.dto;

import java.util.List;

public record LevelTestStartResponse(
        Long sessionId,
        List<Question> questions
) {
    public record Question(
            int questionIndex,
            String text
    ) {
    }
}
