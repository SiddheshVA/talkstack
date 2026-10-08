package com.talkstack.talkstack_backend.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Turns on @Scheduled jobs unless talkstack.jobs.enabled=false (tests run the jobs directly instead).
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "talkstack.jobs.enabled", havingValue = "true", matchIfMissing = true)
public class SchedulingConfig {
}
