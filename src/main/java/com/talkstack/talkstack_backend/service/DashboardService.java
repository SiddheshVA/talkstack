package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.dto.dashboard.DashboardFluencyResponse;
import com.talkstack.talkstack_backend.dto.dashboard.DashboardInterviewsResponse;
import com.talkstack.talkstack_backend.dto.dashboard.DashboardMistakesResponse;
import com.talkstack.talkstack_backend.dto.dashboard.DashboardProgressResponse;
import com.talkstack.talkstack_backend.dto.dashboard.DashboardSummaryResponse;
import com.talkstack.talkstack_backend.dto.dashboard.DashboardWeakAreasResponse;
import com.talkstack.talkstack_backend.dto.dashboard.DatePoint;
import com.talkstack.talkstack_backend.entity.LevelAssessment;
import com.talkstack.talkstack_backend.entity.PracticeSession;
import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.MistakeType;
import com.talkstack.talkstack_backend.entity.enums.RoundType;
import com.talkstack.talkstack_backend.entity.enums.SessionMode;
import com.talkstack.talkstack_backend.repository.DashboardQueries;
import com.talkstack.talkstack_backend.repository.LevelAssessmentRepository;
import com.talkstack.talkstack_backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;

import static com.talkstack.talkstack_backend.repository.DashboardQueries.asDouble;
import static com.talkstack.talkstack_backend.repository.DashboardQueries.asLong;

/**
 * Dashboard read models. No AI calls: everything comes from stored data, mostly aggregated in the database.
 * Each method runs in one read-only transaction with a few queries. Dates are in the app timezone.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {

    private static final int DAILY_WORDS_GOAL = 5;
    private static final int RECHECK_AFTER_DAYS = 7;
    private static final int TOP_REPEATED_MISTAKES = 10;
    private static final int TOP_FILLER_WORDS = 10;
    private static final int RECENT_INTERVIEWS = 5;
    private static final int WEAK_AREA_SOURCES = 5;
    private static final int MIN_INTERVIEWS_FOR_WEAKEST = 2;

    // Score at which each CEFR level starts (the bands the AI graders use)
    private static final Map<CefrLevel, Integer> LEVEL_STARTS = Map.of(
            CefrLevel.A1, 0, CefrLevel.A2, 21, CefrLevel.B1, 41, CefrLevel.B2, 61, CefrLevel.C1, 76, CefrLevel.C2, 91);

    private final UserRepository userRepository;
    private final LevelAssessmentRepository levelAssessmentRepository;
    private final DashboardQueries queries;
    private final Clock clock;

    public DashboardSummaryResponse summary(String email) {
        User user = findUser(email);
        LocalDate today = LocalDate.now(clock);
        LocalDate weekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LevelAssessment latest = levelAssessmentRepository.findFirstByUserIdOrderByAssessedAtDescIdDesc(user.getId()).orElse(null);

        Map<String, Long> sessionsByMode = new LinkedHashMap<>();
        for (SessionMode mode : SessionMode.values()) {
            sessionsByMode.put(mode.name(), 0L);
        }
        long sessions = 0;
        long totalSeconds = 0;
        long weekSessions = 0;
        long weekSeconds = 0;
        long todaySeconds = 0;
        long interviewsCompleted = 0;
        for (Object[] row : queries.finishedSessionTotals(user.getId(), today.atStartOfDay(), weekStart.atStartOfDay())) {
            sessionsByMode.put(((SessionMode) row[0]).name(), asLong(row[1]));
            sessions += asLong(row[1]);
            totalSeconds += asLong(row[2]);
            weekSessions += asLong(row[3]);
            weekSeconds += asLong(row[4]);
            todaySeconds += asLong(row[5]);
            interviewsCompleted += asLong(row[6]);
        }
        Object[] words = queries.dailyWordCounts(user.getId(), today);

        return new DashboardSummaryResponse(
                user.getName(),
                user.getCurrentLevel(),
                user.getCurrentLevel() == null,
                latest == null ? null : new DashboardSummaryResponse.LatestAssessment(latest.getLevel(), latest.getType(),
                        latest.getFluencyScore(), latest.getGrammarScore(), latest.getVocabularyScore(),
                        latest.getPronunciationScore(), latest.getAssessedAt()),
                levelProgress(user, latest),
                latest != null && latest.getAssessedAt().isBefore(LocalDateTime.now(clock).minusDays(RECHECK_AFTER_DAYS)),
                new DashboardSummaryResponse.Streak(
                        displayStreak(user, today),
                        user.getCurrentStreak(),
                        Math.max(user.getLongestStreak(), user.getCurrentStreak()),
                        user.getLastActiveDate()),
                new DashboardSummaryResponse.Today(today, (int) asLong(words[1]), (int) asLong(words[0]), DAILY_WORDS_GOAL,
                        minutes(todaySeconds)),
                new DashboardSummaryResponse.Totals(sessionsByMode, sessions, minutes(totalSeconds),
                        minutes(queries.speakingSeconds(user.getId())), asLong(words[2]), interviewsCompleted),
                new DashboardSummaryResponse.ThisWeek(weekStart, weekSessions, minutes(weekSeconds)));
    }

    public DashboardProgressResponse progress(String email, DashboardRange range) {
        User user = findUser(email);
        LocalDate today = LocalDate.now(clock);
        LocalDate from = range.from(today);

        // Merge sessions and level assessments per day, weighting every score equally
        Map<LocalDate, double[]> sums = new TreeMap<>(); // fluency sum/count, grammar sum/count, vocabulary sum/count
        List<DatePoint> interviewContent = new ArrayList<>();
        for (Object[] row : queries.sessionSkillsByDay(user.getId(), from)) {
            addSkills(sums, (LocalDate) row[0], row);
            if (row[7] != null) {
                interviewContent.add(new DatePoint((LocalDate) row[0], round1(asDouble(row[7]))));
            }
        }
        for (Object[] row : queries.assessmentSkillsByDay(user.getId(), from)) {
            addSkills(sums, (LocalDate) row[0], row);
        }
        List<DashboardProgressResponse.SkillPoint> skills = new ArrayList<>();
        sums.forEach((date, s) -> {
            if (s[1] + s[3] + s[5] > 0) {
                skills.add(new DashboardProgressResponse.SkillPoint(date, mean(s[0], s[1]), mean(s[2], s[3]), mean(s[4], s[5])));
            }
        });
        List<DashboardProgressResponse.LevelPoint> levels = queries.levelHistory(user.getId(), from).stream()
                .map(row -> new DashboardProgressResponse.LevelPoint(((LocalDateTime) row[0]).toLocalDate(),
                        (CefrLevel) row[1], ((CefrLevel) row[1]).ordinal() + 1))
                .toList();
        return new DashboardProgressResponse(range.value(), from, today, skills, interviewContent, levels);
    }

    public DashboardMistakesResponse mistakes(String email, DashboardRange range) {
        User user = findUser(email);
        LocalDate today = LocalDate.now(clock);
        LocalDate from = range.from(today);

        Map<MistakeType, Long> byType = new LinkedHashMap<>();
        for (MistakeType type : MistakeType.values()) {
            byType.put(type, 0L);
        }
        queries.mistakeCountsByType(user.getId(), from).forEach(row -> byType.put((MistakeType) row[0], asLong(row[1])));

        // Weekly trend: mistakes made in sessions / finished sessions
        Map<LocalDate, long[]> weeks = new TreeMap<>();
        queries.sessionMistakesByDay(user.getId(), from)
                .forEach(row -> weeks.computeIfAbsent(weekStart((LocalDate) row[0]), w -> new long[2])[0] += asLong(row[1]));
        queries.finishedSessionsByDay(user.getId(), from)
                .forEach(row -> weeks.computeIfAbsent(weekStart((LocalDate) row[0]), w -> new long[2])[1] += asLong(row[1]));
        List<DashboardMistakesResponse.WeekPoint> trend = new ArrayList<>();
        weeks.forEach((week, c) -> trend.add(new DashboardMistakesResponse.WeekPoint(week, c[0], c[1],
                c[1] == 0 ? 0.0 : Math.round(c[0] * 100.0 / c[1]) / 100.0)));

        return new DashboardMistakesResponse(range.value(), from, today,
                byType.entrySet().stream().map(e -> new DashboardMistakesResponse.TypeCount(e.getKey(), e.getValue())).toList(),
                topRepeated(queries.mistakeGroups(user.getId(), from)),
                trend);
    }

    public DashboardFluencyResponse fluency(String email, DashboardRange range) {
        User user = findUser(email);
        LocalDate today = LocalDate.now(clock);
        LocalDate from = range.from(today);

        List<DashboardFluencyResponse.SessionPoint> perSession = new ArrayList<>();
        List<DatePoint> wordsPerMinute = new ArrayList<>();
        for (Object[] row : queries.fillerSessionsByDay(user.getId(), from)) {
            LocalDate date = (LocalDate) row[0];
            long count = asLong(row[1]);
            perSession.add(new DashboardFluencyResponse.SessionPoint(date, round1(asLong(row[2]) / (double) count), count));
            if (row[3] != null) {
                wordsPerMinute.add(new DatePoint(date, round1(asDouble(row[3]))));
            }
        }

        // Filler words are counted from the stored text; per-minute rates only use voice answers
        Map<String, Long> fillerCounts = new HashMap<>();
        Map<LocalDate, long[]> voice = new TreeMap<>(); // fillers, speaking seconds
        for (Object[] row : queries.spokenUserMessages(user.getId(), from)) {
            List<String> fillers = TextAnalysis.findFillerWords((String) row[1]);
            fillers.forEach(f -> fillerCounts.merge(f, 1L, Long::sum));
            if (row[2] != null) {
                long[] v = voice.computeIfAbsent((LocalDate) row[0], d -> new long[2]);
                v[0] += fillers.size();
                v[1] += asLong(row[2]);
            }
        }
        List<DatePoint> fillersPerMinute = new ArrayList<>();
        voice.forEach((date, v) -> {
            if (v[1] > 0) {
                fillersPerMinute.add(new DatePoint(date, round1(v[0] * 60.0 / v[1])));
            }
        });
        List<DashboardFluencyResponse.WordCount> top = fillerCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
                .limit(TOP_FILLER_WORDS)
                .map(e -> new DashboardFluencyResponse.WordCount(e.getKey(), e.getValue()))
                .toList();
        return new DashboardFluencyResponse(range.value(), from, today, perSession, fillersPerMinute, wordsPerMinute, top);
    }

    public DashboardInterviewsResponse interviews(String email) {
        User user = findUser(email);
        List<DashboardInterviewsResponse.Group> byRole = groups(queries.interviewScoresBy(user.getId(), "role"));
        List<DashboardInterviewsResponse.Group> byRound = groups(queries.interviewScoresBy(user.getId(), "roundType"));
        List<DashboardInterviewsResponse.RecentInterview> recent = queries.recentFinishedInterviews(user.getId(), RECENT_INTERVIEWS)
                .stream()
                .map(s -> new DashboardInterviewsResponse.RecentInterview(s.getId(), s.getEndedAt().toLocalDate(),
                        s.getInterviewRole(), s.getRoundType(), s.getContentScore()))
                .toList();
        DashboardInterviewsResponse.Group weakest = byRound.stream()
                .filter(g -> g.interviews() >= MIN_INTERVIEWS_FOR_WEAKEST)
                .min(Comparator.comparingDouble(DashboardInterviewsResponse.Group::averageContentScore))
                .orElse(null);
        return new DashboardInterviewsResponse(byRole, byRound, recent, weakest);
    }

    public DashboardWeakAreasResponse weakAreas(String email) {
        User user = findUser(email);
        LocalDate today = LocalDate.now(clock);

        // The 5 most recent sources (assessments and scored sessions) that recorded weaknesses
        record Source(LocalDateTime at, List<String> weaknesses) {
        }
        List<Source> sources = new ArrayList<>();
        levelAssessmentRepository.findTop5ByUserIdAndWeaknessesIsNotNullOrderByAssessedAtDescIdDesc(user.getId())
                .forEach(a -> sources.add(new Source(a.getAssessedAt(), a.getWeaknesses())));
        queries.recentSessionsWithWeaknesses(user.getId(), WEAK_AREA_SOURCES)
                .forEach(s -> sources.add(new Source(s.getEndedAt(), s.getWeaknesses())));
        sources.sort(Comparator.comparing(Source::at).reversed());

        record Tally(String text, long count, LocalDateTime lastSeen) {
        }
        Map<String, Tally> tallies = new LinkedHashMap<>();
        // Newest first, so the first wording seen for a weakness is the most recent one
        for (Source source : sources.subList(0, Math.min(WEAK_AREA_SOURCES, sources.size()))) {
            for (String weakness : source.weaknesses()) {
                if (weakness == null || weakness.isBlank()) {
                    continue;
                }
                tallies.merge(normalise(weakness), new Tally(weakness.trim(), 1, source.at()),
                        (old, add) -> new Tally(old.text(), old.count() + 1, old.lastSeen()));
            }
        }
        List<DashboardWeakAreasResponse.Weakness> weaknesses = tallies.values().stream()
                .sorted(Comparator.comparingLong(Tally::count).reversed().thenComparing(Tally::lastSeen, Comparator.reverseOrder()))
                .map(t -> new DashboardWeakAreasResponse.Weakness(t.text(), t.count(), t.lastSeen()))
                .toList();

        LocalDate mistakesFrom = DashboardRange.D30.from(today);
        List<DashboardMistakesResponse.TypeCount> topTypes = queries.mistakeCountsByType(user.getId(), mistakesFrom).stream()
                .map(row -> new DashboardMistakesResponse.TypeCount((MistakeType) row[0], asLong(row[1])))
                .sorted(Comparator.comparingLong(DashboardMistakesResponse.TypeCount::count).reversed()
                        .thenComparing(DashboardMistakesResponse.TypeCount::type))
                .limit(3)
                .toList();
        return new DashboardWeakAreasResponse(weaknesses, topTypes, mistakesFrom);
    }

    // ---- helpers ----

    private DashboardSummaryResponse.LevelProgress levelProgress(User user, LevelAssessment latest) {
        CefrLevel level = user.getCurrentLevel();
        if (level == null || latest == null || latest.getFluencyScore() == null || latest.getGrammarScore() == null
                || latest.getVocabularyScore() == null) {
            return null;
        }
        double assessmentMean = (latest.getFluencyScore() + latest.getGrammarScore() + latest.getVocabularyScore()) / 3.0;
        Object[] since = queries.skillScoresSince(user.getId(), latest.getAssessedAt());
        long sessions = asLong(since[0]);
        double sessionMean = sessions == 0 ? 0 : asDouble(since[1]);
        double average = (assessmentMean + sessions * sessionMean) / (1 + sessions);

        int bandStart = LEVEL_STARTS.get(level);
        CefrLevel next = level == CefrLevel.C2 ? null : CefrLevel.values()[level.ordinal() + 1];
        if (next == null) {
            return new DashboardSummaryResponse.LevelProgress(level, null, round1(average), (int) (1 + sessions),
                    bandStart, null, 100.0, 0.0);
        }
        int nextStart = LEVEL_STARTS.get(next);
        double percent = Math.max(0, Math.min(100, (average - bandStart) * 100.0 / (nextStart - bandStart)));
        return new DashboardSummaryResponse.LevelProgress(level, next, round1(average), (int) (1 + sessions),
                bandStart, nextStart, round1(percent), round1(Math.max(0, nextStart - average)));
    }

    // The streak still counts if the user practised today or yesterday
    private static int displayStreak(User user, LocalDate today) {
        LocalDate last = user.getLastActiveDate();
        return last != null && !last.isBefore(today.minusDays(1)) ? user.getCurrentStreak() : 0;
    }

    private static void addSkills(Map<LocalDate, double[]> sums, LocalDate date, Object[] row) {
        double[] s = sums.computeIfAbsent(date, d -> new double[6]);
        for (int i = 0; i < 6; i++) {
            Object value = row[i + 1];
            s[i] += value == null ? 0 : ((Number) value).doubleValue();
        }
    }

    private static List<DashboardMistakesResponse.RepeatedMistake> topRepeated(List<Object[]> rows) {
        record Variant(String corrected, MistakeType type, long count, LocalDateTime lastSeen) {
        }
        Map<String, List<Variant>> byText = new HashMap<>();
        for (Object[] row : rows) {
            byText.computeIfAbsent(normalise((String) row[0]), k -> new ArrayList<>())
                    .add(new Variant((String) row[1], (MistakeType) row[2], asLong(row[3]), (LocalDateTime) row[4]));
        }
        return byText.entrySet().stream()
                .map(e -> {
                    List<Variant> variants = e.getValue();
                    Variant mostCommon = variants.stream()
                            .max(Comparator.comparingLong(Variant::count).thenComparing(Variant::lastSeen))
                            .orElseThrow();
                    return new DashboardMistakesResponse.RepeatedMistake(e.getKey(), mostCommon.corrected(), mostCommon.type(),
                            variants.stream().mapToLong(Variant::count).sum(),
                            variants.stream().map(Variant::lastSeen).max(Comparator.naturalOrder()).orElseThrow());
                })
                .sorted(Comparator.comparingLong(DashboardMistakesResponse.RepeatedMistake::count).reversed()
                        .thenComparing(DashboardMistakesResponse.RepeatedMistake::lastSeen, Comparator.reverseOrder()))
                .limit(TOP_REPEATED_MISTAKES)
                .toList();
    }

    private static List<DashboardInterviewsResponse.Group> groups(List<Object[]> rows) {
        return rows.stream()
                .map(row -> new DashboardInterviewsResponse.Group(
                        row[0] instanceof RoundType round ? round.name() : String.valueOf(row[0]),
                        asLong(row[1]), round1(asDouble(row[2]))))
                .sorted(Comparator.comparing(DashboardInterviewsResponse.Group::name))
                .toList();
    }

    // Lower case, single spaces, no trailing punctuation: "I have fixed." and "i have  fixed" are the same
    private static String normalise(String text) {
        return text.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").replaceAll("[\\p{Punct}\\s]+$", "");
    }

    private static LocalDate weekStart(LocalDate date) {
        return date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    private static Double mean(double sum, double count) {
        return count == 0 ? null : round1(sum / count);
    }

    private static double minutes(long seconds) {
        return round1(seconds / 60.0);
    }

    private static Double round1(Double value) {
        return value == null ? null : Math.round(value * 10.0) / 10.0;
    }

    private static double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new UsernameNotFoundException("User not found"));
    }
}
