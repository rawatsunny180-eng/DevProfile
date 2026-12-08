package com.devprofile.config;

import com.devprofile.service.JwtService;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

// Stateless JWT security: no server sessions, each request carries its own token.
@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtService jwtService) throws Exception {
        http
            .csrf(csrf -> csrf.disable()) // REST API with Bearer tokens, no cookies/forms
            .cors(cors -> {}) // uses the corsConfigurationSource bean below
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                // /api/resume and /api/import/linkedin are open to guests but still see the user if a token is sent.
                // /error is where Spring sends failed requests; keep it open so error statuses come through.
                .requestMatchers("/api/health", "/api/auth/**", "/api/resume", "/api/import/linkedin", "/api/photo", "/error")
                    .permitAll()
                .anyRequest().authenticated())
            // Not signed in on a protected URL -> 401 (Spring's default here would be 403).
            .exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
            // Created with "new" (not a @Component) so Spring doesn't also register it as a second servlet filter.
            .addFilterBefore(new JwtAuthFilter(jwtService), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    // CORS: lets the browser call this API from another site (the frontend on its own Render URL).
    // Only FRONTEND_URL is allowed, e.g. https://devprofile.onrender.com. Empty = no cross-site calls,
    // which is fine locally because the Vite proxy / nginx make calls look same-site.
    @Bean
    public CorsConfigurationSource corsConfigurationSource(@Value("${app.frontend-url:}") String frontendUrl) {
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        if (!frontendUrl.isBlank()) {
            CorsConfiguration config = new CorsConfiguration();
            config.setAllowedOrigins(List.of(frontendUrl.replaceAll("/$", ""))); // browsers send the origin without a trailing slash
            config.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
            config.setAllowedHeaders(List.of("Authorization", "Content-Type"));
            config.setMaxAge(3600L); // browser may cache the preflight (OPTIONS) answer for an hour
            source.registerCorsConfiguration("/api/**", config);
        }
        return source;
    }
}
