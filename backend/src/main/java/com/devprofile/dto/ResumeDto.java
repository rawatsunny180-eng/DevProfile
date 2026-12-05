package com.devprofile.dto;

import com.devprofile.model.SavedResume;
import com.fasterxml.jackson.annotation.JsonRawValue;
import java.time.Instant;

// @JsonRawValue: "data" is already a JSON string, so send it as a JSON object, not as a quoted string.
public record ResumeDto(Long id, Instant createdAt, @JsonRawValue String data) {
    public static ResumeDto from(SavedResume r) {
        return new ResumeDto(r.getId(), r.getCreatedAt(), r.getData());
    }
}
