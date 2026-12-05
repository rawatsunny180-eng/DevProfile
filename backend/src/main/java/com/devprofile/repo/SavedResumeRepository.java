package com.devprofile.repo;

import com.devprofile.model.SavedResume;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SavedResumeRepository extends JpaRepository<SavedResume, Long> {
    List<SavedResume> findByUserIdOrderByCreatedAtDesc(Long userId);
}
