package com.devprofile.service;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import java.util.List;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

// Checks a Google ID token: signed by Google, not expired, and issued for OUR client id.
@Service
public class GoogleTokenVerifier {

    private final GoogleIdTokenVerifier verifier;

    public GoogleTokenVerifier(@Value("${app.google-client-id}") String clientId) {
        // The library downloads and caches Google's public keys to check the signature.
        this.verifier = new GoogleIdTokenVerifier.Builder(new NetHttpTransport(), GsonFactory.getDefaultInstance())
                .setAudience(List.of(clientId))
                .build();
    }

    // Returns the token's payload (sub, email, name, picture) or empty if invalid.
    public Optional<GoogleIdToken.Payload> verify(String idToken) {
        try {
            GoogleIdToken token = verifier.verify(idToken); // null when invalid
            return Optional.ofNullable(token).map(GoogleIdToken::getPayload);
        } catch (Exception e) { // malformed token or network problem
            return Optional.empty();
        }
    }
}
