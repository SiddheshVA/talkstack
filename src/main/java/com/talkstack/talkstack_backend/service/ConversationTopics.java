package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.entity.enums.CefrLevel;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Default conversation topics per CEFR level, a mix of everyday and software engineering topics.
 */
public final class ConversationTopics {

    private static final List<String> BASIC = List.of(
            "Your typical working day",
            "Your favourite programming language and why",
            "Your hobbies and weekend plans",
            "Your team and your role in it",
            "Working from home or from the office",
            "A tool or app you use every day",
            "Food and lunch breaks at work",
            "Learning a new skill"
    );

    private static final List<String> INTERMEDIATE = List.of(
            "A bug that was hard to find",
            "Code reviews: what makes them useful",
            "Working from home vs. the office",
            "A project you are proud of",
            "How you keep learning new technologies",
            "Travel and holidays",
            "Meetings: which ones are useful and which are not",
            "Explaining a technical idea to a non-technical person",
            "Your dream job in five years"
    );

    private static final List<String> ADVANCED = List.of(
            "Technical debt: when to pay it down",
            "Will AI change how software engineers work?",
            "Monolith vs. microservices trade-offs",
            "Handling disagreement in a technical discussion",
            "What makes a good engineering culture",
            "Remote work and team communication",
            "Balancing speed and quality under deadlines",
            "Ethics in software engineering",
            "Mentoring junior developers"
    );

    private static final Map<CefrLevel, List<String>> BY_LEVEL = Map.of(
            CefrLevel.A1, BASIC,
            CefrLevel.A2, BASIC,
            CefrLevel.B1, INTERMEDIATE,
            CefrLevel.B2, INTERMEDIATE,
            CefrLevel.C1, ADVANCED,
            CefrLevel.C2, ADVANCED
    );

    private ConversationTopics() {
    }

    public static List<String> forLevel(CefrLevel level) {
        return BY_LEVEL.get(level);
    }

    public static String randomFor(CefrLevel level) {
        List<String> topics = forLevel(level);
        return topics.get(ThreadLocalRandom.current().nextInt(topics.size()));
    }
}
