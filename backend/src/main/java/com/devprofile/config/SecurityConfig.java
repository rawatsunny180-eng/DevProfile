package com.devprofile.config;

import com.devprofile.service.JwtService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

// Stateless JWT security: no server sessions, each request carries its own token.
@Configuration
public class SecurityConfig {

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http, JwtService jwtService) throws Exception {
        http
            .csrf(csrf -> csrf.disable()) // REST API with Bearer tokens, no cookies/forms
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                // /api/resume and /api/import/linkedin are open to guests but still see the user if a token is sent.
                // /error is where Spring sends failed requests; keep it open so error statuses come through.
                // /api/stats/** is a temporary test endpoint (step 5), removed in step 8.
                .requestMatchers("/api/health", "/api/auth/**", "/api/resume", "/api/import/linkedin", "/api/stats/**", "/error")
                    .permitAll()
                .anyRequest().authenticated())
            // Not signed in on a protected URL -> 401 (Spring's default here would be 403).
            .exceptionHandling(e -> e.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
            // Created with "new" (not a @Component) so Spring doesn't also register it as a second servlet filter.
            .addFilterBefore(new JwtAuthFilter(jwtService), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}
