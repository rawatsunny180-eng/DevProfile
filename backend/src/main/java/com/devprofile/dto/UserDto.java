package com.devprofile.dto;

import com.devprofile.model.AppUser;

// What the frontend sees about a user (never expose the entity directly).
public record UserDto(Long id, String email, String name, String pictureUrl) {
    public static UserDto from(AppUser u) {
        return new UserDto(u.getId(), u.getEmail(), u.getName(), u.getPictureUrl());
    }
}
