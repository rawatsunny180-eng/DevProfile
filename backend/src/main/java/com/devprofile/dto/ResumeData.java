package com.devprofile.dto;

import java.util.List;
import java.util.Map;

// A generated resume. Also the JSON stored in SavedResume.data for signed-in users.
// name/email/photoUrl are null for guests.
// platforms: platform id -> stats, only for platforms that worked.
// errors: platform id -> message, only for platforms that failed, e.g. {"github": "GitHub user not found"}.
public record ResumeData(String name, String email, String photoUrl,
        Map<String, PlatformStats> platforms, Map<String, String> errors,
        List<String> bullets, List<ItemRequest> items) {
}
