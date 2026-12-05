package com.devprofile.web;

import com.devprofile.dto.ResumeDto;
import com.devprofile.dto.ResumeSummaryDto;
import com.devprofile.service.ResumeService;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

// Saved resumes. Note: "/api/resumes" (plural, signed-in) is not "/api/resume" (guest generator).
@RestController
@RequestMapping("/api/resumes")
public class ResumeController {

    private final ResumeService resumeService;

    public ResumeController(ResumeService resumeService) {
        this.resumeService = resumeService;
    }

    @GetMapping
    public List<ResumeSummaryDto> list(@AuthenticationPrincipal Long userId) {
        return resumeService.list(userId);
    }

    @GetMapping("/{id}")
    public ResumeDto get(@AuthenticationPrincipal Long userId, @PathVariable Long id) {
        return resumeService.get(userId, id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Long userId, @PathVariable Long id) {
        resumeService.delete(userId, id);
    }
}
