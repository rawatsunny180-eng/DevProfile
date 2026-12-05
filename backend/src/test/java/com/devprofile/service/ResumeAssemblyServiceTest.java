package com.devprofile.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verifyNoInteractions;

import com.devprofile.connector.StatsConnector;
import com.devprofile.dto.PlatformStats;
import com.devprofile.dto.ResumeData;
import com.devprofile.dto.ResumeRequest;
import com.devprofile.model.AppUser;
import com.devprofile.model.Profile;
import com.devprofile.repo.AppUserRepository;
import com.devprofile.repo.ProfileRepository;
import com.devprofile.repo.SavedResumeRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

class ResumeAssemblyServiceTest {

    private final AppUserRepository users = mock(AppUserRepository.class);
    private final SavedResumeRepository resumes = mock(SavedResumeRepository.class);
    private final ProfileRepository profiles = mock(ProfileRepository.class);

    // A fake connector: "fetch" runs the given function instead of calling a real API.
    private static StatsConnector connector(String platform, Function<String, PlatformStats> fetch) {
        return new StatsConnector() {
            public String platform() {
                return platform;
            }

            public PlatformStats fetch(String username) {
                return fetch.apply(username);
            }
        };
    }

    private static PlatformStats github(String username) {
        return new PlatformStats("github", username, "Octo", null, List.of(), List.of("Java"),
                120, 40, 3, 10, List.of(), false, null);
    }

    private ResumeAssemblyService service(StatsConnector... connectors) {
        return new ResumeAssemblyService(List.of(connectors), users, resumes, profiles, new ObjectMapper());
    }

    @Test
    void missingAndFailingPlatformsDoNotBreakTheResume() {
        StatsConnector gh = connector("github", ResumeAssemblyServiceTest::github);
        StatsConnector lc = connector("leetcode", u -> {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "LeetCode user not found");
        });
        StatsConnector cf = connector("codeforces", u -> {
            throw new AssertionError("blank handle must not be fetched");
        });

        // Guest (userId null), Codeforces left blank.
        ResumeData data = service(gh, lc, cf).generate(new ResumeRequest("octo", "nobody", "  ", null), null);

        assertEquals(List.of("github"), List.copyOf(data.platforms().keySet()));
        assertEquals("LeetCode user not found", data.errors().get("leetcode"));
        assertTrue(data.bullets().get(0).startsWith("Made 100+ contributions on GitHub"));
        assertTrue(data.items().isEmpty());
        assertNull(data.name()); // guests get no personal fields
        verifyNoInteractions(resumes); // nothing saved for guests
    }

    @Test
    void emptyRequestGivesEmptyResume() {
        ResumeData data = service(connector("github", ResumeAssemblyServiceTest::github)).generate(null, null);

        assertTrue(data.platforms().isEmpty());
        assertTrue(data.errors().isEmpty());
        assertTrue(data.bullets().isEmpty());
    }

    @Test
    void signedInUserGetsHeadlineAndSummaryButGuestDoesNot() {
        AppUser user = new AppUser();
        user.setId(7L);
        user.setName("Ada");
        Profile profile = new Profile();
        profile.setHeadline("Backend developer");
        profile.setSummary("I build Spring Boot APIs.");
        // The fake repositories return this user and profile for id 7.
        when(users.findById(7L)).thenReturn(Optional.of(user));
        when(profiles.findByUserId(7L)).thenReturn(Optional.of(profile));
        ResumeAssemblyService svc = service();

        ResumeData signedIn = svc.generate(null, 7L);
        assertEquals("Backend developer", signedIn.headline());
        assertEquals("I build Spring Boot APIs.", signedIn.summary());

        ResumeData guest = svc.generate(null, null);
        assertNull(guest.headline());
        assertNull(guest.summary());
    }
}
