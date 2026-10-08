package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.entity.SessionMessage;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;
import com.talkstack.talkstack_backend.repository.SessionMessageRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.List;

/**
 * Fills SessionMessage.fillerWordCount / fillerWords for USER messages saved before those columns existed.
 * Runs once at startup, in batches of 500, one transaction per batch; a no-op once everything is filled.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class FillerWordBackfill implements ApplicationRunner {

    private final SessionMessageRepository sessionMessageRepository;
    private final TransactionTemplate transactionTemplate;

    @Override
    public void run(ApplicationArguments args) {
        int updated = backfill();
        if (updated > 0) {
            log.info("Backfilled filler words on {} messages", updated);
        }
    }

    /** @return the number of messages updated */
    public int backfill() {
        int total = 0;
        while (true) {
            Integer batch = transactionTemplate.execute(status -> {
                List<SessionMessage> messages =
                        sessionMessageRepository.findTop500BySenderAndFillerWordCountIsNullOrderByIdAsc(MessageSender.USER);
                messages.forEach(SessionMessage::withFillerWords);
                return messages.size();
            });
            if (batch == null || batch == 0) {
                return total;
            }
            total += batch;
        }
    }
}
