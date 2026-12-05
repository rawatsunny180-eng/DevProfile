package com.devprofile.web;

import com.devprofile.dto.UserDto;
import com.devprofile.repo.AppUserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class MeController {

    private final AppUserRepository users;

    public MeController(AppUserRepository users) {
        this.users = users;
    }

    // @AuthenticationPrincipal gives us the user id JwtAuthFilter put there.
    @GetMapping("/api/me")
    public UserDto me(@AuthenticationPrincipal Long userId) {
        return users.findById(userId).map(UserDto::from)
                // Valid token but the user was deleted: treat as signed out.
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }
}
