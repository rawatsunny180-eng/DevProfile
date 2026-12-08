package com.devprofile.dto;

import java.util.List;
import java.util.Map;

// A generated resume. Also the JSON stored in SavedResume.data for signed-in users.
// name/email/photoUrl/headline/summary/phone/location/languages/interests are null for guests
// (all but the first three come from the Profile page).
// platforms: platform id -> stats, only for platforms that worked.
// errors: platform id -> message, only for platforms that failed, e.g. {"github": "GitHub user not found"}.
public record ResumeData(String name, String email, String photoUrl,
        String headline, String summary, String phone, String location,
        String languages, String interests,
        Map<String, PlatformStats> platforms, Map<String, String> errors,
        List<String> bullets, List<ItemRequest> items) {
}
