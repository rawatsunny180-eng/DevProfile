package com.devprofile.dto;

// A public repo shown as a resume project.
public record ProjectDto(String name, String description, String language, int stars, String url) {
}
