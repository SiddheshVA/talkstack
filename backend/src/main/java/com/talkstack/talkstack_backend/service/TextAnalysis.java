package com.talkstack.talkstack_backend.service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Server-side text checks for spoken practice (no AI): filler words, word counts and daily word usage.
 */
public final class TextAnalysis {

    // Hesitation sounds and filler adverbs, counted wherever they appear as whole words
    private static final Pattern ALWAYS_FILLERS = Pattern.compile(
            "\\b(u+m+|u+h+|uhm+|e+r+m*|hmm+|basically|actually|literally)\\b",
            Pattern.CASE_INSENSITIVE);

    // Fillers that are also normal words ("I like Java", "do you know Kafka?", "I mean it").
    // Counted only when set off by a comma or at the start of the message, e.g. "it was, like, slow",
    // "you know, the build failed", "Like, I tried it".
    private static final Pattern COMMA_FILLERS = Pattern.compile(
            "(?:^|[,.!?;]\\s*)(like|you know|i mean)\\s*,",
            Pattern.CASE_INSENSITIVE);

    private static final Pattern WORD = Pattern.compile("[\\p{L}\\p{N}'’-]+");

    private TextAnalysis() {
    }

    /** Filler words found in the text, lower case, one entry per occurrence, in order of appearance. */
    public static List<String> findFillerWords(String text) {
        List<Match> matches = new ArrayList<>();
        collect(ALWAYS_FILLERS.matcher(text), 1, matches);
        collect(COMMA_FILLERS.matcher(text), 1, matches);
        return matches.stream()
                .sorted(Comparator.comparingInt(Match::position))
                .map(Match::word)
                .toList();
    }

    public static int countWords(String text) {
        Matcher m = WORD.matcher(text);
        int count = 0;
        while (m.find()) {
            count++;
        }
        return count;
    }

    /**
     * True if the word or phrase appears in the text as whole words, case-insensitive. Spaces and hyphens
     * are interchangeable ("trade-off" / "trade off"), and single words also match common inflections
     * ("refactor" -> "refactored", "refactoring", "refactors").
     */
    public static boolean containsWord(String text, String wordOrPhrase) {
        return usagePattern(wordOrPhrase).matcher(text).find();
    }

    private static Pattern usagePattern(String wordOrPhrase) {
        String[] parts = wordOrPhrase.trim().toLowerCase(Locale.ROOT).split("[\\s-]+");
        StringBuilder regex = new StringBuilder("(?<![\\p{L}\\p{N}])");
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) {
                regex.append("[\\s-]+");
            }
            regex.append(Pattern.quote(parts[i]));
        }
        if (parts.length == 1) {
            regex.append("(?:s|es|d|ed|ing)?");
        }
        regex.append("(?![\\p{L}\\p{N}])");
        return Pattern.compile(regex.toString(), Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    }

    private static void collect(Matcher matcher, int group, List<Match> matches) {
        while (matcher.find()) {
            matches.add(new Match(matcher.start(group), matcher.group(group).toLowerCase(Locale.ROOT)));
        }
    }

    private record Match(int position, String word) {
    }
}
