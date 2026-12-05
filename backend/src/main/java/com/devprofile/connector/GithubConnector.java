package com.devprofile.connector;

import com.devprofile.dto.DayCount;
import com.devprofile.dto.PlatformStats;
import com.devprofile.dto.ProjectDto;
import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

// Reads public GitHub data.
// - Profile, repos, languages: REST API (works without a token, 60 requests/hour per IP).
// - Contributions: with GITHUB_TOKEN, the GraphQL contribution calendar (exact, last year).
//   Without a token, the public events API, which only returns recent events
//   (at most 300 events / about 90 days), so those numbers are marked approximate.
@Component
public class GithubConnector implements StatsConnector {

    private static final int TOP_LANGUAGES = 5;
    private static final int EVENT_PAGES = 3; // GitHub serves at most 3 pages of 100 events

    private static final String CALENDAR_QUERY = """
            query($login: String!) {
              user(login: $login) {
                contributionsCollection {
                  contributionCalendar {
                    totalContributions
                    weeks { contributionDays { date contributionCount } }
                  }
                }
              }
            }""";

    private final RestClient client;
    private final boolean hasToken;

    // @Value reads app.github-token from application.yml (empty string when GITHUB_TOKEN is not set).
    public GithubConnector(@Value("${app.github-token:}") String token) {
        this.hasToken = !token.isBlank();
        RestClient.Builder builder = RestClient.builder()
                .baseUrl("https://api.github.com")
                .defaultHeader("Accept", "application/vnd.github+json")
                .defaultHeader("User-Agent", "devprofile") // GitHub rejects requests without one
                // Turn GitHub error statuses into our own errors, which GlobalExceptionHandler formats.
                .defaultStatusHandler(HttpStatusCode::isError, (req, res) -> {
                    if (res.getStatusCode().value() == 404) {
                        throw new ResponseStatusException(HttpStatus.NOT_FOUND, "GitHub user not found");
                    }
                    throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                            "GitHub API error " + res.getStatusCode().value() + " (rate limit or bad token?)");
                });
        if (hasToken) {
            builder.defaultHeader("Authorization", "Bearer " + token);
        }
        this.client = builder.build();
    }

    @Override
    public String platform() {
        return "github";
    }

    @Override
    public PlatformStats fetch(String username) {
        JsonNode user = client.get().uri("/users/{u}", username).retrieve().body(JsonNode.class);
        String login = user.path("login").asText(username);
        String name = user.path("name").isTextual() ? user.path("name").asText() : login;

        JsonNode repos = client.get()
                .uri("/users/{u}/repos?type=owner&sort=updated&per_page=100", login)
                .retrieve().body(JsonNode.class);
        List<ProjectDto> projects = new ArrayList<>();
        Map<String, Integer> languageCounts = new HashMap<>();
        for (JsonNode r : repos) {
            if (r.path("fork").asBoolean()) {
                continue; // forks are other people's code, not your projects
            }
            String language = r.path("language").isTextual() ? r.path("language").asText() : null;
            projects.add(new ProjectDto(r.path("name").asText(),
                    r.path("description").isTextual() ? r.path("description").asText() : null,
                    language, r.path("stargazers_count").asInt(), r.path("html_url").asText()));
            if (language != null) {
                languageCounts.merge(language, 1, Integer::sum); // count repos per main language
            }
        }
        List<String> topLanguages = languageCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .limit(TOP_LANGUAGES).map(Map.Entry::getKey).toList();

        // TreeMap keeps days sorted by date, which the streak code needs.
        TreeMap<LocalDate, Integer> days = hasToken ? calendarDays(login) : eventDays(login);
        int total = days.values().stream().mapToInt(Integer::intValue).sum();
        List<DayCount> activity = days.entrySet().stream()
                .map(e -> new DayCount(e.getKey(), e.getValue())).toList();

        return new PlatformStats(platform(), login, name, user.path("avatar_url").asText(null),
                projects, topLanguages, total, days.size(), Streaks.current(days), Streaks.longest(days),
                activity, !hasToken, null);
    }

    // Exact daily contribution counts for the last year (needs a token: GraphQL never works anonymously).
    private TreeMap<LocalDate, Integer> calendarDays(String login) {
        JsonNode res = client.post().uri("/graphql")
                .body(Map.of("query", CALENDAR_QUERY, "variables", Map.of("login", login)))
                .retrieve().body(JsonNode.class);
        TreeMap<LocalDate, Integer> days = new TreeMap<>();
        JsonNode weeks = res.path("data").path("user").path("contributionsCollection")
                .path("contributionCalendar").path("weeks");
        for (JsonNode week : weeks) {
            for (JsonNode day : week.path("contributionDays")) {
                int count = day.path("contributionCount").asInt();
                if (count > 0) {
                    days.put(LocalDate.parse(day.path("date").asText()), count);
                }
            }
        }
        return days;
    }

    // Approximate: each public event (push, PR, issue, ...) counts as 1 on its UTC day.
    private TreeMap<LocalDate, Integer> eventDays(String login) {
        TreeMap<LocalDate, Integer> days = new TreeMap<>();
        for (int page = 1; page <= EVENT_PAGES; page++) {
            JsonNode events = client.get()
                    .uri("/users/{u}/events/public?per_page=100&page={p}", login, page)
                    .retrieve().body(JsonNode.class);
            for (JsonNode e : events) {
                // created_at looks like "2026-12-01T14:03:22Z"
                LocalDate date = OffsetDateTime.parse(e.path("created_at").asText()).toLocalDate();
                days.merge(date, 1, Integer::sum);
            }
            if (events.size() < 100) {
                break; // last page
            }
        }
        return days;
    }
}
