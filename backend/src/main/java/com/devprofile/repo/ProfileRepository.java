package com.devprofile.repo;

import com.devprofile.model.Profile;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProfileRepository extends JpaRepository<Profile, Long> {
    // "UserId" means profile.user.id
    Optional<Profile> findByUserId(Long userId);

    void deleteByUserId(Long userId);
}
