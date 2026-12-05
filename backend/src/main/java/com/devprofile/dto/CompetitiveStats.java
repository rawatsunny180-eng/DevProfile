package com.devprofile.dto;

import java.util.Map;

// Contest-site stats (Codeforces now, LeetCode later). Null in PlatformStats for GitHub.
// solvedByRating: problem rating -> solved count, e.g. {800: 12, 900: 5}. Unrated problems are left out.
// solvedByTag: tag -> solved count, most-solved first, e.g. {"greedy": 20, "math": 15}.
public record CompetitiveStats(int rating, int maxRating, String rank, int solvedCount,
        Map<Integer, Integer> solvedByRating, Map<String, Integer> solvedByTag) {
}
