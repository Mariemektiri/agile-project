package com.agile.agile_project.security;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class SecurityConfig {

    private final JwtFilter jwtFilter;
    private final RestAuthenticationEntryPoint authenticationEntryPoint;

    public SecurityConfig(JwtFilter jwtFilter, RestAuthenticationEntryPoint authenticationEntryPoint) {
        this.jwtFilter = jwtFilter;
        this.authenticationEntryPoint = authenticationEntryPoint;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {

        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session ->
                        session.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )
                // Sans jeton : 401. Role insuffisant : 403 (comportement par defaut, inchange)
                .exceptionHandling(ex -> ex.authenticationEntryPoint(authenticationEntryPoint))
                .authorizeHttpRequests(auth -> auth

                        // 🔓 SWAGGER
                        .requestMatchers(
                                "/v3/api-docs/**",
                                "/swagger-ui/**",
                                "/swagger-ui.html"
                        ).permitAll()

                        // 🔓 SANTE ET METRIQUES (sondes Kubernetes, Prometheus)
                        .requestMatchers("/actuator/health", "/actuator/health/**",
                                "/actuator/prometheus").permitAll()

                        // 🔓 PAGE D'ERREUR (sinon une erreur 500 est renvoyee au client en 403)
                        .requestMatchers("/error").permitAll()

                        // 🔓 AUTH
                        .requestMatchers("/api/auth/**").permitAll()

                        // 👤 USERS (SCRUM MASTER uniquement, toutes methodes : suppression comprise)
                        .requestMatchers("/api/users/**")
                        .hasRole("SCRUM_MASTER")

                        // 📦 PRODUCT BACKLOG
                        .requestMatchers(HttpMethod.POST, "/api/product-backlogs/**")
                        .hasRole("PO")
                        .requestMatchers(HttpMethod.GET, "/api/product-backlogs/**")
                        .hasAnyRole("PO", "SCRUM_MASTER", "DEV")

                        // 📘 USER STORIES (PO)
                        .requestMatchers(HttpMethod.POST, "/api/user-stories/**")
                        .hasRole("PO")

                        // 📉 BURNDOWN (tous les roles authentifies, avant la regle des sprints)
                        .requestMatchers(HttpMethod.GET, "/api/sprints/*/burndown")
                        .authenticated()

                        // 🏃 SPRINT (SCRUM MASTER)
                        .requestMatchers("/api/sprints/**")
                        .hasRole("SCRUM_MASTER")

                        // ✅ TASKS (DEV)
                        .requestMatchers(HttpMethod.POST, "/api/tasks/**")
                        .hasRole("DEV")

                        // 🔒 TOUT LE RESTE
                        .anyRequest().authenticated()
                )
                .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
