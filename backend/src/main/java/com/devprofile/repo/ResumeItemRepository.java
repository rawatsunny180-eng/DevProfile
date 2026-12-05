package com.devprofile.repo;

import com.devprofile.model.ResumeItem;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResumeItemRepository extends JpaRepository<ResumeItem, Long> {
    List<ResumeItem> findByUserIdOrderBySortOrderAsc(Long userId);
}
