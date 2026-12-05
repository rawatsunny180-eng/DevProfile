package com.devprofile.connector;

import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.TreeMap;

// Streak math shared by all connectors. The map holds only active days (count > 0), sorted by date.
final class Streaks {

    private Streaks() {
    }

    // Days in a row with activity, ending today. If today has nothing yet, the streak
    // still counts from yesterday (the day isn't over). Example: active Dec 2,3,4, today Dec 5 -> 3.
    static int current(TreeMap<LocalDate, Integer> days) {
        LocalDate day = LocalDate.now(ZoneOffset.UTC);
        // Some sources (GitHub's calendar) use the user's time zone, which may already be "tomorrow" vs UTC.
        if (!days.isEmpty() && days.lastKey().isAfter(day)) {
            day = days.lastKey();
        }
        if (!days.containsKey(day)) {
            day = day.minusDays(1);
        }
        int streak = 0;
        while (days.containsKey(day)) {
            streak++;
            day = day.minusDays(1);
        }
        return streak;
    }

    // Longest run of consecutive active days. Example: Jan 1,2,3, Jan 7,8 -> 3.
    static int longest(TreeMap<LocalDate, Integer> days) {
        int longest = 0;
        int run = 0;
        LocalDate previous = null;
        for (LocalDate day : days.keySet()) {
            run = (previous != null && previous.plusDays(1).equals(day)) ? run + 1 : 1;
            longest = Math.max(longest, run);
            previous = day;
        }
        return longest;
    }
}
