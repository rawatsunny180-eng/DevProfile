package com.devprofile.dto;

import com.devprofile.model.ResumeItemType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

// Body of POST/PUT /api/items. Dates are "yyyy-MM-dd"; endDate null means "present".
public record ItemRequest(
        @NotNull ResumeItemType type,
        @NotBlank @Size(max = 255) String title,
        @Size(max = 255) String organization,
        @Size(max = 255) String location,
        LocalDate startDate,
        LocalDate endDate,
        @Size(max = 5000) String description,
        @Size(max = 50) String grade, // optional, e.g. "CGPA 8.2"
        Integer sortOrder) { // null = 0
}
