package com.devprofile.web;

import com.devprofile.dto.UserDto;
import com.devprofile.repo.AppUserRepository;
import com.devprofile.service.AccountService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class MeController {

    private final AppUserRepository users;
    private final AccountService accountService;

    public MeController(AppUserRepository users, AccountService accountService) {
        this.users = users;
        this.accountService = accountService;
    }

    // @AuthenticationPrincipal gives us the user id JwtAuthFilter put there.
    @GetMapping("/api/me")
    public UserDto me(@AuthenticationPrincipal Long userId) {
        return users.findById(userId).map(UserDto::from)
                // Valid token but the user was deleted: treat as signed out.
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
    }

    // Deletes the account and all its data. The frontend should then drop its token.
    @DeleteMapping("/api/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMe(@AuthenticationPrincipal Long userId) {
        accountService.deleteAccount(userId);
    }
}
