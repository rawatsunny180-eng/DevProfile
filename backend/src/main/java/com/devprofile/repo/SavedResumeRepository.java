package com.devprofile.repo;

import com.devprofile.model.SavedResume;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SavedResumeRepository extends JpaRepository<SavedResume, Long> {
    List<SavedResume> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<SavedResume> findByIdAndUserId(Long id, Long userId);

    void deleteByUserId(Long userId);
}
