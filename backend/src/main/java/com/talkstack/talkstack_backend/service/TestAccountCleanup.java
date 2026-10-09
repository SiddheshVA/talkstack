package com.talkstack.talkstack_backend.service;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Finds and deletes the throwaway accounts that automated runs create (Playwright e2e, screenshots, manual
 * debugging): emails at example.com that start with e2e., shots., dbg, c. or p. Real users are never matched
 * (example.com is reserved for documentation). Run it through {@link TestAccountCleanupRunner} (dev profile).
 */
@Service
@RequiredArgsConstructor
public class TestAccountCleanup {

    static final List<String> PREFIXES = List.of("e2e.", "shots.", "dbg", "c.", "p.");
    private static final String DOMAIN = "@example.com";

    private final EntityManager entityManager;

    /** Emails of the matching accounts, sorted. */
    @Transactional(readOnly = true)
    public List<String> findEmails() {
        return entityManager.createQuery("select u.email from User u where lower(u.email) like :domain", String.class)
                .setParameter("domain", "%" + DOMAIN)
                .getResultList().stream()
                .filter(TestAccountCleanup::isTestEmail)
                .sorted()
                .toList();
    }

    /**
     * Deletes the matching accounts and everything they own, children first (no cascades in the schema).
     * Shared words stay. @return the number of users deleted
     */
    @Transactional
    public int deleteAll() {
        List<Long> ids = entityManager.createQuery(
                        "select u.id, u.email from User u where lower(u.email) like :domain", Object[].class)
                .setParameter("domain", "%" + DOMAIN)
                .getResultList().stream()
                .filter(row -> isTestEmail((String) row[1]))
                .map(row -> (Long) row[0])
                .toList();
        if (ids.isEmpty()) {
            return 0;
        }
        String sessionsOfUsers = "select s.id from PracticeSession s where s.user.id in :ids";
        for (String jpql : List.of(
                "delete from SessionMessage m where m.session.id in (" + sessionsOfUsers + ")",
                "delete from Mistake m where m.user.id in :ids",
                "delete from UserDailyWord w where w.user.id in :ids",
                "delete from LevelAssessment a where a.user.id in :ids",
                "delete from PracticeSession s where s.user.id in :ids",
                "delete from User u where u.id in :ids")) {
            entityManager.createQuery(jpql).setParameter("ids", ids).executeUpdate();
        }
        return ids.size();
    }

    static boolean isTestEmail(String email) {
        String lower = email.toLowerCase();
        return lower.endsWith(DOMAIN) && PREFIXES.stream().anyMatch(lower::startsWith);
    }
}
