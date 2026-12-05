package com.devprofile.repo;

import com.devprofile.model.AppUser;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

// Spring writes the implementation; the method name becomes the SQL query.
public interface AppUserRepository extends JpaRepository<AppUser, Long> {
    Optional<AppUser> findByGoogleSubject(String googleSubject);
}
