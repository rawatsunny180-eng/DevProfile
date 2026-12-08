package com.devprofile.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.mockito.Mockito.verifyNoInteractions;

import com.devprofile.connector.StatsConnector;
import com.devprofile.dto.ItemRequest;
import com.devprofile.dto.PlatformStats;
import com.devprofile.dto.ResumeData;
import com.devprofile.dto.ResumeRequest;
import com.devprofile.model.AppUser;
import com.devprofile.model.Profile;
import com.devprofile.model.ResumeItem;
import com.devprofile.model.ResumeItemType;
import com.devprofile.repo.AppUserRepository;
import com.devprofile.repo.ProfileRepository;
import com.devprofile.repo.ResumeItemRepository;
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
    private final ResumeItemRepository savedItems = mock(ResumeItemRepository.class);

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
        return new ResumeAssemblyService(List.of(connectors), users, resumes, profiles, savedItems, new ObjectMapper());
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
    void signedInUserGetsProfileFieldsButGuestDoesNot() {
        AppUser user = new AppUser();
        user.setId(7L);
        user.setName("Ada");
        Profile profile = new Profile();
        profile.setHeadline("Backend developer");
        profile.setSummary("I build Spring Boot APIs.");
        profile.setPhone("+91 98765 43210");
        profile.setLocation("Pune, India");
        // The fake repositories return this user and profile for id 7.
        when(users.findById(7L)).thenReturn(Optional.of(user));
        when(profiles.findByUserId(7L)).thenReturn(Optional.of(profile));
        ResumeAssemblyService svc = service();

        ResumeData signedIn = svc.generate(null, 7L);
        assertEquals("Backend developer", signedIn.headline());
        assertEquals("I build Spring Boot APIs.", signedIn.summary());
        assertEquals("+91 98765 43210", signedIn.phone());
        assertEquals("Pune, India", signedIn.location());

        ResumeData guest = svc.generate(null, null);
        assertNull(guest.headline());
        assertNull(guest.summary());
        assertNull(guest.phone());
        assertNull(guest.location());
    }

    @Test
    void signedInUserGetsSavedItemsMergedWithLinkedInWithoutDuplicates() {
        AppUser user = new AppUser();
        user.setId(7L);
        ResumeItem saved = new ResumeItem();
        saved.setType(ResumeItemType.EDUCATION);
        saved.setTitle("B.Tech, Computer Science");
        saved.setOrganization("IIT Delhi");
        saved.setGrade("CGPA 8.2");
        when(users.findById(7L)).thenReturn(Optional.of(user));
        when(savedItems.findByUserIdOrderBySortOrderAsc(7L)).thenReturn(List.of(saved));

        // The first LinkedIn item is the same degree with different case and spaces, so it is dropped.
        List<ItemRequest> linkedin = List.of(
                new ItemRequest(ResumeItemType.EDUCATION, "b.tech,  computer science", " iit delhi", null, null, null, null, null, 0),
                new ItemRequest(ResumeItemType.SKILL, "Java", null, null, null, null, null, null, 0));
        ResumeData data = service().generate(new ResumeRequest(null, null, null, linkedin), 7L);

        assertEquals(List.of("B.Tech, Computer Science", "Java"), data.items().stream().map(ItemRequest::title).toList());
        assertEquals("CGPA 8.2", data.items().get(0).grade()); // the saved copy wins
    }

    @Test
    void profileEducationHidesAllLinkedInEducation() {
        AppUser user = new AppUser();
        user.setId(7L);
        ResumeItem saved = new ResumeItem();
        saved.setType(ResumeItemType.EDUCATION);
        saved.setTitle("B.Tech, Computer Science");
        saved.setOrganization("IIT Delhi");
        when(users.findById(7L)).thenReturn(Optional.of(user));
        when(savedItems.findByUserIdOrderBySortOrderAsc(7L)).thenReturn(List.of(saved));

        // A different LinkedIn degree is still dropped; LinkedIn experience is kept.
        List<ItemRequest> linkedin = List.of(
                new ItemRequest(ResumeItemType.EDUCATION, "Class XII", "DPS", null, null, null, null, null, 0),
                new ItemRequest(ResumeItemType.EXPERIENCE, "Intern", "Acme", null, null, null, null, null, 1));
        ResumeData data = service().generate(new ResumeRequest(null, null, null, linkedin), 7L);

        assertEquals(List.of("B.Tech, Computer Science", "Intern"), data.items().stream().map(ItemRequest::title).toList());
    }

    @Test
    void linkedInEducationIsUsedWhenProfileHasNone() {
        AppUser user = new AppUser();
        user.setId(7L);
        when(users.findById(7L)).thenReturn(Optional.of(user));
        when(savedItems.findByUserIdOrderBySortOrderAsc(7L)).thenReturn(List.of());

        List<ItemRequest> linkedin = List.of(
                new ItemRequest(ResumeItemType.EDUCATION, "Class XII", "DPS", null, null, null, null, null, 0));
        ResumeData data = service().generate(new ResumeRequest(null, null, null, linkedin), 7L);

        assertEquals(List.of("Class XII"), data.items().stream().map(ItemRequest::title).toList());
    }
}
