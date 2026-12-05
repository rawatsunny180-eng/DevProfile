package com.devprofile.web;

import com.devprofile.connector.StatsConnector;
import com.devprofile.dto.PlatformStats;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

// TEMPORARY test endpoint (step 5). Remove in step 8 when the resume endpoint uses the connectors.
// Example: GET /api/stats/github/torvalds
@RestController
public class StatsController {

    // Spring injects every StatsConnector bean (only GithubConnector for now).
    private final List<StatsConnector> connectors;

    public StatsController(List<StatsConnector> connectors) {
        this.connectors = connectors;
    }

    @GetMapping("/api/stats/{platform}/{username}")
    public PlatformStats stats(@PathVariable String platform, @PathVariable String username) {
        StatsConnector connector = connectors.stream()
                .filter(c -> c.platform().equals(platform))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown platform"));
        return connector.fetch(username);
    }
}
