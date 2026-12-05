package com.devprofile.web;

import com.devprofile.dto.ResumeData;
import com.devprofile.dto.ResumeRequest;
import com.devprofile.service.ResumeAssemblyService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

// POST /api/resume: open to guests. If a valid token is sent, userId is set and the resume is saved.
@RestController
public class GenerateResumeController {

    private final ResumeAssemblyService assembly;

    public GenerateResumeController(ResumeAssemblyService assembly) {
        this.assembly = assembly;
    }

    // required = false: an empty body is fine and returns an empty resume.
    @PostMapping("/api/resume")
    public ResumeData generate(@AuthenticationPrincipal Long userId,
            @Valid @RequestBody(required = false) ResumeRequest request) {
        return assembly.generate(request, userId);
    }
}
