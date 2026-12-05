package com.devprofile.service;

import com.devprofile.repo.AppUserRepository;
import com.devprofile.repo.ProfileRepository;
import com.devprofile.repo.ResumeItemRepository;
import com.devprofile.repo.SavedResumeRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AccountService {

    private final AppUserRepository users;
    private final ProfileRepository profiles;
    private final ResumeItemRepository items;
    private final SavedResumeRepository resumes;

    public AccountService(AppUserRepository users, ProfileRepository profiles,
            ResumeItemRepository items, SavedResumeRepository resumes) {
        this.users = users;
        this.profiles = profiles;
        this.items = items;
        this.resumes = resumes;
    }

    // Child rows first (they point to the user via a foreign key), then the user.
    // One transaction: if anything fails, nothing is deleted.
    @Transactional
    public void deleteAccount(Long userId) {
        items.deleteByUserId(userId);
        resumes.deleteByUserId(userId);
        profiles.deleteByUserId(userId);
        users.deleteById(userId);
    }
}
