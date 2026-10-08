package com.talkstack.talkstack_backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;

/**
 * The app's business timezone, used to decide what "today" is (e.g. for daily words).
 * Inject the Clock and use LocalDate.now(clock) instead of LocalDate.now().
 */
@Configuration
public class TimeConfig {

    @Bean
    public Clock clock(@Value("${talkstack.timezone}") String timezone) {
        return Clock.system(ZoneId.of(timezone));
    }
}
