package com.devprofile.service;

import com.devprofile.connector.StatsConnector;
import com.devprofile.dto.CompetitiveStats;
import com.devprofile.dto.ItemRequest;
import com.devprofile.dto.PlatformStats;
import com.devprofile.dto.ResumeData;
import com.devprofile.dto.ResumeRequest;
import com.devprofile.model.AppUser;
import com.devprofile.model.Profile;
import com.devprofile.model.ResumeItem;
import com.devprofile.model.ResumeItemType;
import com.devprofile.model.SavedResume;
import com.devprofile.repo.AppUserRepository;
import com.devprofile.repo.ProfileRepository;
import com.devprofile.repo.ResumeItemRepository;
import com.devprofile.repo.SavedResumeRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

// Builds a resume: calls the connectors in parallel, writes bullets, and saves it for signed-in users.
@Service
public class ResumeAssemblyService {

    private final Map<String, StatsConnector> connectors = new LinkedHashMap<>();
    private final AppUserRepository users;
    private final SavedResumeRepository resumes;
    private final ProfileRepository profiles;
    private final ResumeItemRepository savedItems;
    private final ObjectMapper json;

    public ResumeAssemblyService(List<StatsConnector> connectorList, AppUserRepository users,
            SavedResumeRepository resumes, ProfileRepository profiles,
            ResumeItemRepository savedItems, ObjectMapper json) {
        connectorList.forEach(c -> connectors.put(c.platform(), c));
        this.users = users;
        this.resumes = resumes;
        this.profiles = profiles;
        this.savedItems = savedItems;
        this.json = json; // Spring's mapper, already set up to write LocalDate as "yyyy-MM-dd"
    }

    // userId is null for guests.
    public ResumeData generate(ResumeRequest request, Long userId) {
        ResumeRequest req = request != null ? request : new ResumeRequest(null, null, null, null);

        // Fixed order so the resume sections always come out the same way.
        Map<String, String> wanted = new LinkedHashMap<>();
        wanted.put("github", req.githubUsername());
        wanted.put("leetcode", req.leetcodeUsername());
        wanted.put("codeforces", req.codeforcesHandle());

        // Start one background task per filled-in platform. supplyAsync returns at once,
        // so all calls run at the same time instead of one after another.
        Map<String, CompletableFuture<PlatformStats>> running = new LinkedHashMap<>();
        wanted.forEach((platform, username) -> {
            if (username != null && !username.isBlank() && connectors.containsKey(platform)) {
                StatsConnector c = connectors.get(platform);
                running.put(platform, CompletableFuture.supplyAsync(() -> c.fetch(username.trim())));
            }
        });

        // Wait for each task. A failure is recorded for that platform only; the rest still count.
        Map<String, PlatformStats> platforms = new LinkedHashMap<>();
        Map<String, String> errors = new LinkedHashMap<>();
        running.forEach((platform, future) -> {
            try {
                platforms.put(platform, future.join());
            } catch (CompletionException e) {
                errors.put(platform, errorMessage(e.getCause()));
            }
        });

        // Signed in = a valid token whose user still exists. Guests get null personal fields.
        AppUser user = userId == null ? null : users.findById(userId).orElse(null);
        // Headline, summary, phone and location from the Profile page. No profile row yet = all null.
        Profile profile = user == null ? null : profiles.findByUserId(user.getId()).orElse(null);
        List<ItemRequest> linkedin = req.linkedinItems() != null ? req.linkedinItems() : List.of();
        // Signed in: saved Profile items first, then LinkedIn items that are not already saved.
        List<ItemRequest> items = user == null ? linkedin
                : merge(savedItems.findByUserIdOrderBySortOrderAsc(user.getId()), linkedin);
        ResumeData data = new ResumeData(
                user != null ? user.getName() : null,
                user != null ? user.getEmail() : null,
                user != null ? user.getPictureUrl() : null,
                profile != null ? profile.getHeadline() : null,
                profile != null ? profile.getSummary() : null,
                profile != null ? profile.getPhone() : null,
                profile != null ? profile.getLocation() : null,
                profile != null ? profile.getLanguages() : null,
                profile != null ? profile.getInterests() : null,
                platforms, errors, bullets(platforms), items);

        // Only signed-in users get a SavedResume. Guests: nothing is written to the database.
        if (user != null) {
            save(user, data);
        }
        return data;
    }

    private void save(AppUser user, ResumeData data) {
        SavedResume saved = new SavedResume();
        saved.setUser(user);
        try {
            saved.setData(json.writeValueAsString(data));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Could not convert resume to JSON", e);
        }
        resumes.save(saved);
    }

    // Saved items keep their Profile order. A LinkedIn item is skipped when a saved item
    // (or an earlier LinkedIn item) has the same type, title and organization, ignoring case and spaces.
    // Education: if the Profile has any education, LinkedIn education is left out completely.
    private static List<ItemRequest> merge(List<ResumeItem> saved, List<ItemRequest> linkedin) {
        List<ItemRequest> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        saved.forEach(i -> {
            ItemRequest r = new ItemRequest(i.getType(), i.getTitle(), i.getOrganization(), i.getLocation(),
                    i.getStartDate(), i.getEndDate(), i.getDescription(), i.getGrade(), i.getSortOrder());
            if (seen.add(key(r))) out.add(r);
        });
        boolean profileHasEducation = saved.stream().anyMatch(i -> i.getType() == ResumeItemType.EDUCATION);
        linkedin.forEach(r -> {
            if (profileHasEducation && r.type() == ResumeItemType.EDUCATION) return; // skip, Profile wins
            if (seen.add(key(r))) out.add(r); // add() returns false if the key was already there
        });
        return out;
    }

    // e.g. "EDUCATION|b.tech, computer science|iit delhi"
    private static String key(ItemRequest r) {
        return r.type() + "|" + norm(r.title()) + "|" + norm(r.organization());
    }

    private static String norm(String s) {
        return s == null ? "" : s.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private static String errorMessage(Throwable t) {
        if (t instanceof ResponseStatusException rse && rse.getReason() != null) {
            return rse.getReason(); // e.g. "LeetCode user not found"
        }
        return "Could not load data";
    }

    // Auto-written resume bullets from the stats.
    private static List<String> bullets(Map<String, PlatformStats> platforms) {
        List<String> out = new ArrayList<>();

        PlatformStats gh = platforms.get("github");
        if (gh != null) {
            if (!gh.projects().isEmpty()) {
                String langs = gh.topLanguages().isEmpty() ? ""
                        : ", mainly in " + String.join(", ", gh.topLanguages().stream().limit(3).toList());
                out.add("Built " + gh.projects().size() + " public projects on GitHub" + langs);
            }
            if (gh.totalContributions() > 0) {
                out.add("Made " + roundDown(gh.totalContributions()) + " contributions on GitHub over "
                        + gh.activeDays() + " active days, longest streak " + gh.longestStreak() + " days");
            }
        }

        PlatformStats lc = platforms.get("leetcode");
        if (lc != null && lc.competitive() != null) {
            CompetitiveStats c = lc.competitive();
            if (c.solvedCount() > 0) {
                // LeetCode puts Easy/Medium/Hard counts in solvedByTag.
                int hardish = c.solvedByTag().getOrDefault("Medium", 0) + c.solvedByTag().getOrDefault("Hard", 0);
                int percent = Math.round(100f * hardish / c.solvedCount());
                out.add("Solved " + roundDown(c.solvedCount()) + " problems on LeetCode, "
                        + percent + "% Medium or Hard");
            }
            if (c.maxRating() > 0) {
                out.add("Reached a LeetCode contest rating of " + c.maxRating()
                        + (c.rank() != null ? " (" + c.rank() + ")" : ""));
            }
        }

        PlatformStats cf = platforms.get("codeforces");
        if (cf != null && cf.competitive() != null) {
            CompetitiveStats c = cf.competitive();
            if (c.solvedCount() > 0) {
                out.add("Solved " + roundDown(c.solvedCount()) + " problems on Codeforces");
            }
            if (c.maxRating() > 0) {
                out.add("Reached a max Codeforces rating of " + c.maxRating()
                        + (c.rank() != null ? " (" + c.rank() + ")" : ""));
            }
        }
        return out;
    }

    // Resume-style round number: 467 -> "450+", 38 -> "30+", 7 -> "7".
    private static String roundDown(int n) {
        if (n >= 100) return (n / 50 * 50) + "+";
        if (n >= 10) return (n / 10 * 10) + "+";
        return String.valueOf(n);
    }
}
