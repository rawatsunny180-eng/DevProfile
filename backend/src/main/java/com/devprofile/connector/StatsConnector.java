package com.devprofile.connector;

import com.devprofile.dto.PlatformStats;

// One implementation per platform (GitHub now; Codeforces and LeetCode later).
// Spring finds every @Component that implements this, so callers can pick one by platform().
public interface StatsConnector {

    // Short lowercase id used in URLs, e.g. "github".
    String platform();

    // Fetch live stats for a username. Throws ResponseStatusException(NOT_FOUND) if the user doesn't exist.
    PlatformStats fetch(String username);
}
