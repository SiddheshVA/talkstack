package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.entity.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.LocalDate;

/**
 * Tracks the user's daily practice streak in the app timezone.
 * Call recordActivity inside the transaction that saves the activity, with a managed User.
 */
@Service
@RequiredArgsConstructor
public class StreakService {

    private final Clock clock;

    public void recordActivity(User user) {
        recordActivity(user, LocalDate.now(clock));
    }

    /**
     * Records activity on a given day, e.g. the day of the last message of an abandoned session that is
     * closed later. A day on or before lastActiveDate changes nothing.
     */
    public void recordActivity(User user, LocalDate today) {
        LocalDate lastActive = user.getLastActiveDate();
        if (lastActive != null && !lastActive.isBefore(today)) {
            return; // already counted today
        }
        boolean continuesStreak = today.minusDays(1).equals(lastActive);
        user.setCurrentStreak(continuesStreak ? user.getCurrentStreak() + 1 : 1);
        user.setLastActiveDate(today);
        user.setLongestStreak(Math.max(user.getLongestStreak(), user.getCurrentStreak()));
    }
}
