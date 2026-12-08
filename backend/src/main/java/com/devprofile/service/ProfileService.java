package com.devprofile.service;

import com.devprofile.dto.ProfileDto;
import com.devprofile.model.Profile;
import com.devprofile.repo.AppUserRepository;
import com.devprofile.repo.ProfileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ProfileService {

    private final ProfileRepository profiles;
    private final AppUserRepository users;

    public ProfileService(ProfileRepository profiles, AppUserRepository users) {
        this.profiles = profiles;
        this.users = users;
    }

    @Transactional
    public ProfileDto get(Long userId) {
        return ProfileDto.from(getOrCreate(userId));
    }

    @Transactional
    public ProfileDto update(Long userId, ProfileDto dto) {
        Profile p = getOrCreate(userId);
        p.setHeadline(dto.headline());
        p.setSummary(dto.summary());
        p.setPhone(dto.phone());
        p.setLocation(dto.location());
        p.setGithubUsername(dto.githubUsername());
        p.setLeetcodeUsername(dto.leetcodeUsername());
        p.setCodeforcesHandle(dto.codeforcesHandle());
        p.setLanguages(dto.languages());
        p.setInterests(dto.interests());
        // No save() needed: inside @Transactional, changes to a loaded entity are written at commit.
        return ProfileDto.from(p);
    }

    // A new user has no profile row yet; make an empty one the first time it is asked for.
    private Profile getOrCreate(Long userId) {
        return profiles.findByUserId(userId).orElseGet(() -> {
            Profile p = new Profile();
            p.setUser(users.findById(userId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User no longer exists")));
            return profiles.save(p);
        });
    }
}
