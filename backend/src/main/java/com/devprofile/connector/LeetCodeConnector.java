package com.devprofile.connector;

import com.devprofile.dto.CompetitiveStats;
import com.devprofile.dto.DayCount;
import com.devprofile.dto.PlatformStats;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

// Reads public LeetCode data from its GraphQL endpoint (no API key needed).
// The endpoint is unofficial and can change, so every failure becomes a clean error, never a crash.
@Component
public class LeetCodeConnector implements StatsConnector {

    // One GraphQL query for everything. $username is filled from "variables" in the request body.
    // - submitStatsGlobal: accepted (solved) counts per difficulty, plus an "All" total.
    // - userCalendar.submissionCalendar: a JSON *string* like {"1733356800": 3, ...} (epoch seconds -> count), past year.
    // - userContestRanking / History: null for users who never did a contest.
    private static final String QUERY = """
            query userStats($username: String!) {
              matchedUser(username: $username) {
                username
                profile { realName userAvatar }
                submitStatsGlobal { acSubmissionNum { difficulty count } }
                userCalendar { submissionCalendar }
              }
              userContestRanking(username: $username) { rating badge { name } }
              userContestRankingHistory(username: $username) { attended rating }
            }
            """;

    private static final ObjectMapper JSON = new ObjectMapper();

    private final RestClient client = RestClient.builder()
            .baseUrl("https://leetcode.com/graphql")
            .defaultHeader("Referer", "https://leetcode.com") // LeetCode rejects some requests without it
            .defaultStatusHandler(HttpStatusCode::isError, (req, res) -> {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "LeetCode API error " + res.getStatusCode().value() + " (rate limit or site down?)");
            })
            .build();

    @Override
    public String platform() {
        return "leetcode";
    }

    @Override
    public PlatformStats fetch(String username) {
        try {
            return load(username);
        } catch (ResponseStatusException e) {
            throw e; // already a clean 404/502
        } catch (Exception e) {
            // Network error, changed response shape, bad JSON... anything else.
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Could not read LeetCode data");
        }
    }

    private PlatformStats load(String username) throws Exception {
        JsonNode data = client.post()
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("query", QUERY, "variables", Map.of("username", username)))
                .retrieve().body(JsonNode.class).path("data");

        // An unknown username gives HTTP 200 with matchedUser = null (plus an "errors" list).
        JsonNode user = data.path("matchedUser");
        if (user.isMissingNode() || user.isNull()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "LeetCode user not found");
        }
        String handle = user.path("username").asText(username);
        String name = user.path("profile").path("realName").asText("").trim();

        // NOTE: these keys are difficulty levels (Easy, Medium, Hard), not topic tags.
        // They go in solvedByTag because CompetitiveStats has no difficulty field.
        Map<String, Integer> byDifficulty = new LinkedHashMap<>();
        int solved = 0;
        for (JsonNode d : user.path("submitStatsGlobal").path("acSubmissionNum")) {
            String level = d.path("difficulty").asText();
            if ("All".equals(level)) {
                solved = d.path("count").asInt();
            } else {
                byDifficulty.put(level, d.path("count").asInt());
            }
        }

        // The calendar is a string holding JSON, so it is parsed a second time.
        TreeMap<LocalDate, Integer> days = new TreeMap<>();
        int submissions = 0;
        String calendar = user.path("userCalendar").path("submissionCalendar").asText("{}");
        for (Map.Entry<String, JsonNode> e : JSON.readTree(calendar).properties()) {
            int count = e.getValue().asInt();
            if (count > 0) {
                LocalDate date = Instant.ofEpochSecond(Long.parseLong(e.getKey()))
                        .atZone(ZoneOffset.UTC).toLocalDate();
                days.merge(date, count, Integer::sum);
                submissions += count;
            }
        }

        // Contest rating is a decimal like 1612.43; rounded. Max = best rating after any attended contest.
        JsonNode ranking = data.path("userContestRanking");
        int rating = (int) Math.round(ranking.path("rating").asDouble(0));
        int maxRating = rating;
        for (JsonNode h : data.path("userContestRankingHistory")) {
            if (h.path("attended").asBoolean()) {
                maxRating = Math.max(maxRating, (int) Math.round(h.path("rating").asDouble()));
            }
        }
        String badge = ranking.path("badge").path("name").asText(null); // e.g. "Knight", or null

        CompetitiveStats competitive = new CompetitiveStats(rating, maxRating, badge, solved,
                Map.of(), byDifficulty);

        List<DayCount> activity = days.entrySet().stream()
                .map(e -> new DayCount(e.getKey(), e.getValue())).toList();
        return new PlatformStats(platform(), handle, name.isEmpty() ? handle : name,
                user.path("profile").path("userAvatar").asText(null), List.of(), List.of(),
                submissions, days.size(), Streaks.current(days), Streaks.longest(days),
                activity, false, competitive);
    }
}
