package com.devprofile.repo;

import com.devprofile.model.ResumeItem;
import com.devprofile.model.ResumeItemType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResumeItemRepository extends JpaRepository<ResumeItem, Long> {
    List<ResumeItem> findByUserIdOrderBySortOrderAsc(Long userId);

    List<ResumeItem> findByUserIdAndTypeOrderBySortOrderAsc(Long userId, ResumeItemType type);

    // Matches only if the item belongs to this user, so nobody can reach another user's item.
    Optional<ResumeItem> findByIdAndUserId(Long id, Long userId);

    void deleteByUserId(Long userId);
}
