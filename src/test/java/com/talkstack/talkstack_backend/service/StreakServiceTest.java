package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.entity.User;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

import static org.assertj.core.api.Assertions.assertThat;

class StreakServiceTest {

    private static final ZoneId KOLKATA = ZoneId.of("Asia/Kolkata");
    // 2026-10-08 00:30 in Kolkata is still 2026-10-07 in UTC: "today" must follow the app timezone
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-10-07T19:00:00Z"), KOLKATA);
    private static final LocalDate TODAY = LocalDate.of(2026, 10, 8);

    private final StreakService streakService = new StreakService(CLOCK);

    @Test
    void firstActivityStartsStreakAtOne() {
        User user = user(0, null);
        streakService.recordActivity(user);
        assertThat(user.getCurrentStreak()).isEqualTo(1);
        assertThat(user.getLastActiveDate()).isEqualTo(TODAY);
    }

    @Test
    void activityAlreadyRecordedTodayChangesNothing() {
        User user = user(4, TODAY);
        streakService.recordActivity(user);
        assertThat(user.getCurrentStreak()).isEqualTo(4);
        assertThat(user.getLastActiveDate()).isEqualTo(TODAY);
    }

    @Test
    void activityYesterdayContinuesStreak() {
        User user = user(4, TODAY.minusDays(1));
        streakService.recordActivity(user);
        assertThat(user.getCurrentStreak()).isEqualTo(5);
        assertThat(user.getLastActiveDate()).isEqualTo(TODAY);
    }

    @Test
    void olderActivityResetsStreakToOne() {
        User user = user(7, TODAY.minusDays(3));
        streakService.recordActivity(user);
        assertThat(user.getCurrentStreak()).isEqualTo(1);
        assertThat(user.getLastActiveDate()).isEqualTo(TODAY);
    }

    @Test
    void longestStreakGrowsWithTheCurrentStreak() {
        User user = user(4, TODAY.minusDays(1));
        user.setLongestStreak(4);
        streakService.recordActivity(user);
        assertThat(user.getCurrentStreak()).isEqualTo(5);
        assertThat(user.getLongestStreak()).isEqualTo(5);
    }

    @Test
    void longestStreakIsKeptWhenTheStreakResets() {
        User user = user(5, TODAY.minusDays(3));
        user.setLongestStreak(9);
        streakService.recordActivity(user);
        assertThat(user.getCurrentStreak()).isEqualTo(1);
        assertThat(user.getLongestStreak()).isEqualTo(9);
    }

    @Test
    void longestStreakCatchesUpForRowsCreatedBeforeTheColumnExisted() {
        User user = user(6, TODAY.minusDays(1)); // longestStreak defaulted to 0
        streakService.recordActivity(user);
        assertThat(user.getLongestStreak()).isEqualTo(7);
    }

    @Test
    void activityOnAnEarlierDayThanLastActiveChangesNothing() {
        User user = user(4, TODAY);
        user.setLongestStreak(4);
        streakService.recordActivity(user, TODAY.minusDays(1)); // e.g. an abandoned session closed later
        assertThat(user.getCurrentStreak()).isEqualTo(4);
        assertThat(user.getLastActiveDate()).isEqualTo(TODAY);
    }

    private static User user(int streak, LocalDate lastActive) {
        return User.builder().currentStreak(streak).lastActiveDate(lastActive).build();
    }
}
