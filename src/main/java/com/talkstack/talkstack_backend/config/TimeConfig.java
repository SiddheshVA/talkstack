package com.talkstack.talkstack_backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.time.ZoneId;
import java.util.TimeZone;

/**
 * The app's business timezone, used to decide what "today" is (e.g. for daily words).
 * Inject the Clock and use LocalDate.now(clock) instead of LocalDate.now().
 */
@Configuration
public class TimeConfig {

    @Bean
    public Clock clock(@Value("${talkstack.timezone}") String timezone) {
        ZoneId zone = ZoneId.of(timezone);
        // Hibernate @CreationTimestamp uses the JVM default zone. Use the app timezone there too, so every
        // stored timestamp (clock-based or Hibernate-generated) is in the same zone for daily grouping
        TimeZone.setDefault(TimeZone.getTimeZone(zone));
        return Clock.system(zone);
    }
}
