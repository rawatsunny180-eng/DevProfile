package com.devprofile.service;

import com.devprofile.dto.AuthResponse;
import com.devprofile.dto.UserDto;
import com.devprofile.model.AppUser;
import com.devprofile.repo.AppUserRepository;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// Google ID token in, our JWT out. Creates the AppUser on first sign-in.
@Service
public class AuthService {

    private final GoogleTokenVerifier googleVerifier;
    private final JwtService jwtService;
    private final AppUserRepository users;

    public AuthService(GoogleTokenVerifier googleVerifier, JwtService jwtService, AppUserRepository users) {
        this.googleVerifier = googleVerifier;
        this.jwtService = jwtService;
        this.users = users;
    }

    @Transactional
    public AuthResponse signInWithGoogle(String idToken) {
        GoogleIdToken.Payload p = googleVerifier.verify(idToken)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid Google token"));

        // Find by Google's stable id, or start a new user.
        AppUser user = users.findByGoogleSubject(p.getSubject()).orElseGet(() -> {
            AppUser u = new AppUser();
            u.setGoogleSubject(p.getSubject());
            return u;
        });
        // Refresh details each sign-in in case they changed on Google's side.
        user.setEmail(p.getEmail());
        user.setName((String) p.get("name"));
        user.setPictureUrl((String) p.get("picture"));
        user = users.save(user);

        return new AuthResponse(jwtService.createToken(user.getId()), UserDto.from(user));
    }
}
