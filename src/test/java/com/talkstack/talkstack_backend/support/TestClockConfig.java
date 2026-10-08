package com.talkstack.talkstack_backend.support;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;

/**
 * A clock tests can move, replacing the app clock (Asia/Kolkata) so "today" is under test control.
 */
@Configuration
@Profile("test")
public class TestClockConfig {

    public static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");
    // 2026-10-08 12:00 in Kolkata
    public static final Instant START = Instant.parse("2026-10-08T06:30:00Z");

    @Bean
    @Primary
    public MutableClock testClock() {
        return new MutableClock(START, ZONE);
    }

    public static final class MutableClock extends Clock {
        private volatile Instant now;
        private final ZoneId zone;

        MutableClock(Instant now, ZoneId zone) {
            this.now = now;
            this.zone = zone;
        }

        public void reset() {
            now = START;
        }

        public void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public ZoneId getZone() {
            return zone;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return new MutableClock(now, zone);
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}
