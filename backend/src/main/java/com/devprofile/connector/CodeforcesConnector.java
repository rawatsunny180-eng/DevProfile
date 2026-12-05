package com.devprofile.connector;

import com.devprofile.dto.CompetitiveStats;
import com.devprofile.dto.DayCount;
import com.devprofile.dto.PlatformStats;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

// Reads public Codeforces data (no API key needed).
// - user.info:   rating, max rating, rank, name, avatar.
// - user.status: every submission, used for solved counts and active days (UTC).
// Docs: https://codeforces.com/apiHelp
@Component
public class CodeforcesConnector implements StatsConnector {

    private final RestClient client = RestClient.builder()
            .baseUrl("https://codeforces.com/api")
            // Codeforces answers 400 with {"status":"FAILED","comment":"handles: User with handle x not found"}
            // for an unknown handle, so 400 becomes the same 404 the GitHub connector gives.
            .defaultStatusHandler(HttpStatusCode::isError, (req, res) -> {
                if (res.getStatusCode().value() == 400) {
                    throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Codeforces user not found");
                }
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                        "Codeforces API error " + res.getStatusCode().value() + " (rate limit or site down?)");
            })
            .build();

    @Override
    public String platform() {
        return "codeforces";
    }

    @Override
    public PlatformStats fetch(String username) {
        // Every Codeforces response looks like {"status":"OK","result":...}.
        JsonNode user = client.get().uri("/user.info?handles={h}", username)
                .retrieve().body(JsonNode.class).path("result").path(0);
        String handle = user.path("handle").asText(username); // correct capitalization
        String name = (user.path("firstName").asText("") + " " + user.path("lastName").asText("")).trim();

        JsonNode submissions = client.get().uri("/user.status?handle={h}", handle)
                .retrieve().body(JsonNode.class).path("result");

        TreeMap<LocalDate, Integer> days = new TreeMap<>(); // submissions per day, sorted for Streaks
        Set<String> solved = new HashSet<>();
        TreeMap<Integer, Integer> byRating = new TreeMap<>(); // sorted 800, 900, ...
        Map<String, Integer> byTag = new HashMap<>();
        for (JsonNode s : submissions) {
            LocalDate date = Instant.ofEpochSecond(s.path("creationTimeSeconds").asLong())
                    .atZone(ZoneOffset.UTC).toLocalDate();
            days.merge(date, 1, Integer::sum);

            if (!"OK".equals(s.path("verdict").asText())) {
                continue; // only accepted submissions count as solved
            }
            JsonNode p = s.path("problem");
            // A problem is e.g. contest 1850, index "A". Set.add returns false if already counted.
            if (!solved.add(p.path("contestId").asText(p.path("problemsetName").asText()) + "-"
                    + p.path("index").asText())) {
                continue;
            }
            if (p.has("rating")) { // unrated problems are left out of the rating buckets
                byRating.merge(p.path("rating").asInt(), 1, Integer::sum);
            }
            for (JsonNode tag : p.path("tags")) {
                byTag.merge(tag.asText(), 1, Integer::sum);
            }
        }

        // Tags sorted most-solved first; LinkedHashMap keeps that order in the JSON.
        Map<String, Integer> tagsSorted = new LinkedHashMap<>();
        byTag.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .forEach(e -> tagsSorted.put(e.getKey(), e.getValue()));

        // Unrated users have no rating/rank fields: 0 and null then.
        CompetitiveStats competitive = new CompetitiveStats(user.path("rating").asInt(0),
                user.path("maxRating").asInt(0), user.path("rank").asText(null),
                solved.size(), byRating, tagsSorted);

        List<DayCount> activity = days.entrySet().stream()
                .map(e -> new DayCount(e.getKey(), e.getValue())).toList();
        return new PlatformStats(platform(), handle, name.isEmpty() ? handle : name,
                user.path("titlePhoto").asText(null), List.of(), List.of(),
                submissions.size(), days.size(), Streaks.current(days), Streaks.longest(days),
                activity, false, competitive);
    }
}
