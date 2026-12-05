package com.devprofile.dto;

import java.util.List;

// What a connector returns for one platform account. Nothing here is saved to the database.
// approximate = true means the activity numbers come from a partial source (e.g. only recent events).
// competitive is only set for contest sites (Codeforces, LeetCode); null for GitHub.
public record PlatformStats(String platform, String username, String name, String avatarUrl,
        List<ProjectDto> projects, List<String> topLanguages,
        int totalContributions, int activeDays, int currentStreak, int longestStreak,
        List<DayCount> activity, boolean approximate, CompetitiveStats competitive) {
}
