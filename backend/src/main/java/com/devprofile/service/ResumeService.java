package com.devprofile.service;

import com.devprofile.dto.ResumeDto;
import com.devprofile.dto.ResumeSummaryDto;
import com.devprofile.model.SavedResume;
import com.devprofile.repo.SavedResumeRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ResumeService {

    private final SavedResumeRepository resumes;

    public ResumeService(SavedResumeRepository resumes) {
        this.resumes = resumes;
    }

    @Transactional(readOnly = true)
    public List<ResumeSummaryDto> list(Long userId) {
        return resumes.findByUserIdOrderByCreatedAtDesc(userId).stream().map(ResumeSummaryDto::from).toList();
    }

    @Transactional(readOnly = true)
    public ResumeDto get(Long userId, Long id) {
        return ResumeDto.from(findOwn(userId, id));
    }

    @Transactional
    public void delete(Long userId, Long id) {
        resumes.delete(findOwn(userId, id));
    }

    private SavedResume findOwn(Long userId, Long id) {
        return resumes.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Resume not found"));
    }
}
