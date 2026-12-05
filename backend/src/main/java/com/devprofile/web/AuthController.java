package com.devprofile.web;

import com.devprofile.dto.AuthResponse;
import com.devprofile.dto.GoogleLoginRequest;
import com.devprofile.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/google")
    public AuthResponse google(@Valid @RequestBody GoogleLoginRequest req) {
        return authService.signInWithGoogle(req.idToken());
    }

    // JWTs are stateless, so there's nothing to delete on the server; the frontend just forgets the token.
    @PostMapping("/logout")
    public ResponseEntity<Void> logout() {
        return ResponseEntity.noContent().build();
    }
}
