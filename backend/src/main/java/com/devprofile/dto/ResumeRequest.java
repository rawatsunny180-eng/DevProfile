package com.devprofile.dto;

import jakarta.validation.Valid;
import java.util.List;

// Body of POST /api/resume. Every field is optional; a blank username skips that platform.
// linkedinItems: items the user kept on the LinkedIn review screen.
public record ResumeRequest(String githubUsername, String leetcodeUsername, String codeforcesHandle,
        List<@Valid ItemRequest> linkedinItems) {
}
