package com.devprofile.web;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Set;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

// Photo proxy for the resume PDF. The browser can't always read Google profile photos directly
// (the other site may block it), so the frontend asks us and we download the image server-side.
// Only Google photo addresses are allowed, so this can't be used to fetch any other URL.
@RestController
@RequestMapping("/api")
public class PhotoController {

    private static final String ALLOWED_DOMAIN = "googleusercontent.com";
    private static final Set<String> IMAGE_TYPES = Set.of("image/jpeg", "image/png"); // what the PDF library can draw
    private static final int MAX_BYTES = 2 * 1024 * 1024; // 2 MB is plenty for a profile photo

    // Redirect.NEVER: a redirect could point outside googleusercontent.com, so we don't follow it.
    private final HttpClient http = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NEVER)
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    // Example: GET /api/photo?url=https://lh3.googleusercontent.com/a/abc=s96-c
    @GetMapping("/photo")
    public ResponseEntity<byte[]> photo(@RequestParam String url) {
        URI uri = checkUrl(url);
        try {
            HttpRequest request = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(5)).GET().build();
            HttpResponse<InputStream> res = http.send(request, HttpResponse.BodyHandlers.ofInputStream());
            try (InputStream body = res.body()) {
                // Content-Type may carry extras like "image/jpeg; charset=..."; keep only the type.
                String type = res.headers().firstValue("Content-Type").orElse("").split(";")[0].trim().toLowerCase();
                if (res.statusCode() != 200 || !IMAGE_TYPES.contains(type)) {
                    throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Photo could not be downloaded");
                }
                // Read at most MAX_BYTES + 1 so a huge file can't fill memory.
                byte[] bytes = body.readNBytes(MAX_BYTES + 1);
                if (bytes.length > MAX_BYTES) {
                    throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Photo is too large");
                }
                return ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType(type))
                        .cacheControl(CacheControl.maxAge(Duration.ofHours(1)))
                        .body(bytes);
            }
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Photo could not be downloaded");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Photo could not be downloaded");
        }
    }

    // Accept only https URLs whose host is googleusercontent.com or a subdomain (e.g. lh3.googleusercontent.com).
    // Checking "ends with .googleusercontent.com" (with the dot) blocks look-alikes such as evilgoogleusercontent.com.
    private static URI checkUrl(String url) {
        URI uri;
        try {
            uri = URI.create(url);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid photo URL");
        }
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase();
        boolean allowedHost = host.equals(ALLOWED_DOMAIN) || host.endsWith("." + ALLOWED_DOMAIN);
        boolean plain = uri.getUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443);
        if (!"https".equalsIgnoreCase(uri.getScheme()) || !allowedHost || !plain) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only Google profile photos are allowed");
        }
        return uri;
    }
}
