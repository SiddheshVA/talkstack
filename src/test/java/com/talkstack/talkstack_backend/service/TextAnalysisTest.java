package com.talkstack.talkstack_backend.service;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class TextAnalysisTest {

    @Test
    void countsHesitationsAndFillerAdverbs() {
        assertThat(TextAnalysis.findFillerWords("Um, I basically fixed the bug, uh, yesterday. Actually it was easy."))
                .containsExactly("um", "basically", "uh", "actually");
    }

    @Test
    void doesNotCountNormalUsesOfLikeYouKnowAndIMean() {
        assertThat(TextAnalysis.findFillerWords("I like Java and I would like to learn Go.")).isEmpty();
        assertThat(TextAnalysis.findFillerWords("Do you know Kafka? I mean it when I say it is great.")).isEmpty();
        assertThat(TextAnalysis.findFillerWords("It looks like a memory leak.")).isEmpty();
    }

    @Test
    void countsLikeYouKnowAndIMeanWhenUsedAsFillers() {
        assertThat(TextAnalysis.findFillerWords("Like, the build was, like, really slow, you know, every day."))
                .containsExactly("like", "like", "you know");
        assertThat(TextAnalysis.findFillerWords("I mean, it works.")).containsExactly("i mean");
    }

    @Test
    void doesNotCountFillerLettersInsideWords() {
        assertThat(TextAnalysis.findFillerWords("The user umbrella error was erased by the summer update.")).isEmpty();
    }

    @Test
    void detectsDailyWordsCaseInsensitivelyWithInflectionsAndHyphens() {
        assertThat(TextAnalysis.containsWord("We REFACTORED the module last week.", "refactor")).isTrue();
        assertThat(TextAnalysis.containsWord("There is always a trade off with caching.", "trade-off")).isTrue();
        assertThat(TextAnalysis.containsWord("Let's catch up after the sprint.", "catch up")).isTrue();
        assertThat(TextAnalysis.containsWord("I prefer refactorings that are small.", "refactor")).isFalse();
        assertThat(TextAnalysis.containsWord("The catcher was up early.", "catch up")).isFalse();
    }

    @Test
    void countsWords() {
        assertThat(TextAnalysis.countWords("I don't think it's a trade-off, really.")).isEqualTo(7);
    }
}
