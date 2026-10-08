package com.talkstack.talkstack_backend.service;

import java.util.List;

/**
 * The fixed level test questions, ordered from easy to harder. Question indexes are 1-based.
 */
public final class LevelTestQuestions {

    public static final List<String> QUESTIONS = List.of(
            "Introduce yourself.",
            "Describe your typical day.",
            "Tell me about a project you worked on and your role in it.",
            "What is the hardest technical problem you solved, and how?",
            "Do you think AI will replace software engineers? Explain your opinion."
    );

    public static final int COUNT = QUESTIONS.size();

    public static String get(int questionIndex) {
        return QUESTIONS.get(questionIndex - 1);
    }

    private LevelTestQuestions() {
    }
}
