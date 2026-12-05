package com.devprofile.dto;

import com.devprofile.model.SavedResume;
import java.time.Instant;

// One row of the saved-resumes list (without the big JSON).
public record ResumeSummaryDto(Long id, Instant createdAt) {
    public static ResumeSummaryDto from(SavedResume r) {
        return new ResumeSummaryDto(r.getId(), r.getCreatedAt());
    }
}
