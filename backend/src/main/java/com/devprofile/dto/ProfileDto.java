package com.devprofile.dto;

import com.devprofile.model.Profile;
import jakarta.validation.constraints.Size;

// Used for both GET (response) and PUT (request body) of /api/profile.
public record ProfileDto(
        @Size(max = 255) String headline,
        @Size(max = 5000) String summary,
        @Size(max = 50) String phone,
        @Size(max = 255) String location,
        @Size(max = 100) String githubUsername,
        @Size(max = 100) String leetcodeUsername,
        @Size(max = 100) String codeforcesHandle,
        @Size(max = 200) String languages,
        @Size(max = 200) String interests) {

    public static ProfileDto from(Profile p) {
        return new ProfileDto(p.getHeadline(), p.getSummary(), p.getPhone(), p.getLocation(),
                p.getGithubUsername(), p.getLeetcodeUsername(), p.getCodeforcesHandle(),
                p.getLanguages(), p.getInterests());
    }
}
