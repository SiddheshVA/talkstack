package com.talkstack.talkstack_backend.ai;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;

/**
 * AI settings: providers and per-task model chains (talkstack.ai.*). Spring AI auto-configuration supports
 * only one provider, so model clients are built by SpringAiModelGateway instead.
 */
@Configuration
@EnableConfigurationProperties(AiProperties.class)
public class AiConfig {
}
