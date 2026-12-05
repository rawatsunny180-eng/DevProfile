package com.devprofile.web;

import com.devprofile.dto.ProfileDto;
import com.devprofile.service.ProfileService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {

    private final ProfileService profileService;

    public ProfileController(ProfileService profileService) {
        this.profileService = profileService;
    }

    @GetMapping
    public ProfileDto get(@AuthenticationPrincipal Long userId) {
        return profileService.get(userId);
    }

    // @Valid runs the @Size checks on ProfileDto; failures go to GlobalExceptionHandler.
    @PutMapping
    public ProfileDto update(@AuthenticationPrincipal Long userId, @Valid @RequestBody ProfileDto body) {
        return profileService.update(userId, body);
    }
}
