package com.devprofile.connector;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.TreeMap;
import org.junit.jupiter.api.Test;

// Same package as Streaks because the class is package-private.
class StreaksTest {

    // Streaks.current() uses today's date in UTC, so the test days are built relative to it.
    private static final LocalDate TODAY = LocalDate.now(ZoneOffset.UTC);

    private static TreeMap<LocalDate, Integer> days(LocalDate... dates) {
        TreeMap<LocalDate, Integer> map = new TreeMap<>();
        for (LocalDate d : dates) map.put(d, 1);
        return map;
    }

    @Test
    void noActivityMeansZero() {
        assertEquals(0, Streaks.current(days()));
        assertEquals(0, Streaks.longest(days()));
    }

    @Test
    void currentCountsBackFromToday() {
        assertEquals(3, Streaks.current(days(TODAY, TODAY.minusDays(1), TODAY.minusDays(2))));
    }

    @Test
    void currentStillCountsWhenTodayIsEmpty() {
        // The day isn't over yet, so yesterday's streak is still alive.
        assertEquals(2, Streaks.current(days(TODAY.minusDays(1), TODAY.minusDays(2))));
    }

    @Test
    void gapResetsCurrentStreak() {
        assertEquals(1, Streaks.current(days(TODAY, TODAY.minusDays(3), TODAY.minusDays(4))));
        assertEquals(0, Streaks.current(days(TODAY.minusDays(2))));
    }

    @Test
    void longestFindsTheLongestRun() {
        TreeMap<LocalDate, Integer> map = days(
                LocalDate.of(2024, 1, 1), LocalDate.of(2024, 1, 2), LocalDate.of(2024, 1, 3),
                LocalDate.of(2024, 1, 7), LocalDate.of(2024, 1, 8));
        assertEquals(3, Streaks.longest(map));
    }
}
