package com.devprofile.web;

import com.devprofile.dto.LinkedInImportResult;
import com.devprofile.service.LinkedInImportService;
import java.io.IOException;
import java.io.InputStream;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

// Public endpoint (see SecurityConfig): turns a LinkedIn PDF into items for review. Saves nothing.
@RestController
@RequestMapping("/api/import")
public class ImportController {

    private static final long MAX_BYTES = 5L * 1024 * 1024; // 5 MB

    private final LinkedInImportService importService;

    public ImportController(LinkedInImportService importService) {
        this.importService = importService;
    }

    // Example: curl -F "file=@Profile.pdf" http://localhost:8080/api/import/linkedin
    @PostMapping(value = "/linkedin", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public LinkedInImportResult linkedin(@RequestParam("file") MultipartFile file) {
        // getSize() comes from the upload's metadata, so this check runs before the content is read.
        // (Spring also enforces 5 MB earlier, via spring.servlet.multipart.max-file-size.)
        if (file.getSize() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "File is larger than 5 MB");
        }
        if (file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No file uploaded");
        }
        String name = file.getOriginalFilename();
        if (name == null || !name.toLowerCase().endsWith(".pdf")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please upload a PDF file");
        }
        try (InputStream in = file.getInputStream()) {
            return importService.parse(in);
        } catch (IOException e) {
            // Not a real PDF, damaged, or password-protected.
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read this file as a PDF");
        }
    }
}
