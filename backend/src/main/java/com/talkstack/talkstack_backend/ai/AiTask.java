package com.talkstack.talkstack_backend.ai;

/**
 * Kinds of AI calls. Each has its own ordered model chain (talkstack.ai.chains.*).
 */
public enum AiTask {
    /** Assessment and grading, always at temperature 0. */
    SCORING,
    /** Generated content such as daily words. */
    GENERATION,
    /** Fast conversation turns. */
    CONVERSATION,
    /** Interview turns, which need strong technical judgement. */
    INTERVIEW
}
