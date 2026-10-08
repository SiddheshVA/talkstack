package com.talkstack.talkstack_backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * Background job settings (talkstack.jobs.*).
 *
 * @param enabled           false turns off all scheduled jobs (the test profile does this)
 * @param abandonedSessions the job that ends conversations / interviews nobody finished
 */
@ConfigurationProperties(prefix = "talkstack.jobs")
public record JobProperties(
        boolean enabled,
        AbandonedSessions abandonedSessions
) {
    /**
     * @param interval        time between runs
     * @param inactiveAfter   a conversation / interview with no new message for this long is abandoned
     * @param maxScoredPerRun at most this many sessions are scored (one AI call each) per run, to protect the AI quota
     * @param giveUpAfter     a session whose scoring keeps failing is closed without scores once inactive for this long
     * @param levelTestAfter  a level test started this long ago and never submitted is closed
     */
    public record AbandonedSessions(
            Duration interval,
            Duration inactiveAfter,
            int maxScoredPerRun,
            Duration giveUpAfter,
            Duration levelTestAfter
    ) {
    }
}
