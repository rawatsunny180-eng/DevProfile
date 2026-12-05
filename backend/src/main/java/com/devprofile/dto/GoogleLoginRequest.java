package com.devprofile.dto;

import jakarta.validation.constraints.NotBlank;

// Body of POST /api/auth/google: {"idToken": "..."} from Google's sign-in button.
public record GoogleLoginRequest(@NotBlank String idToken) {}
