package com.talkstack.talkstack_backend.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Dev-only: removes the automated-test accounts (see {@link TestAccountCleanup}) at startup. The extra arguments
 * start it without a web server or jobs, so it runs once and exits (even while the API is running on 8080).
 * <pre>
 * # list what would be deleted
 * SPRING_PROFILES_ACTIVE=dev ./mvnw spring-boot:run -Dspring-boot.run.arguments="--talkstack.dev.delete-test-accounts=dry-run --spring.main.web-application-type=none --talkstack.jobs.enabled=false"
 * # delete
 * SPRING_PROFILES_ACTIVE=dev ./mvnw spring-boot:run -Dspring-boot.run.arguments="--talkstack.dev.delete-test-accounts=true --spring.main.web-application-type=none --talkstack.jobs.enabled=false"
 * </pre>
 */
@Slf4j
@Component
@Profile("dev")
@ConditionalOnProperty("talkstack.dev.delete-test-accounts")
@RequiredArgsConstructor
public class TestAccountCleanupRunner implements ApplicationRunner {

    private final TestAccountCleanup cleanup;
    private final org.springframework.core.env.Environment environment;

    @Override
    public void run(ApplicationArguments args) {
        List<String> emails = cleanup.findEmails();
        if ("dry-run".equals(environment.getProperty("talkstack.dev.delete-test-accounts"))) {
            log.info("Test-account cleanup (dry run): {} accounts match: {}", emails.size(), emails);
            return;
        }
        int deleted = cleanup.deleteAll();
        log.info("Test-account cleanup: deleted {} accounts and their data", deleted);
    }
}
