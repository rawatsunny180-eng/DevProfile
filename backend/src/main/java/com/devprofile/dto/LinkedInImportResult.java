package com.devprofile.dto;

import java.util.List;

// Response of POST /api/import/linkedin. Nothing is saved: the user reviews "items" and can
// POST each one to /api/items. "warning" is null when the import looks fine.
public record LinkedInImportResult(List<ItemRequest> items, String warning) {
}
