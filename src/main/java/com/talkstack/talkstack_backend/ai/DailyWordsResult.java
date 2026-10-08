package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.WordCategory;

import java.util.List;

/**
 * Structured output for daily word generation.
 */
public record DailyWordsResult(
        List<GeneratedWord> words
) {
    public record GeneratedWord(
            String word,
            String meaning,
            String exampleSentence,
            CefrLevel level,
            WordCategory category
    ) {
        public boolean isComplete() {
            return word != null && !word.isBlank() && word.length() <= 60
                    && meaning != null && !meaning.isBlank()
                    && exampleSentence != null && !exampleSentence.isBlank()
                    && level != null && category != null;
        }
    }

    public boolean hasWords() {
        return words != null && !words.isEmpty();
    }
}
