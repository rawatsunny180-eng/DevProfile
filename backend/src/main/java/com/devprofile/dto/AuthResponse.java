package com.devprofile.dto;

// Returned after sign-in: our JWT plus the user, so the frontend needs no extra call.
public record AuthResponse(String token, UserDto user) {}
