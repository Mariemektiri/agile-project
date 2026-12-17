package com.agile.agile_project.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.Map;

/**
 * Reponses 401 de la chaine de securite, au meme format JSON que GlobalExceptionHandler.
 * Celui-ci ne voit que les exceptions des controleurs, pas celles des filtres.
 */
@Component
public class RestAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private final JsonMapper jsonMapper;

    public RestAuthenticationEntryPoint(JsonMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
    }

    /** Appele par Spring Security quand une route protegee est demandee sans authentification. */
    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response,
                         AuthenticationException authException) throws IOException {
        write(response, "UNAUTHORIZED", "Authentification requise");
    }

    /** Appele par JwtFilter quand un jeton est fourni mais inutilisable. */
    void rejectInvalidToken(HttpServletResponse response) throws IOException {
        write(response, "INVALID_TOKEN", "Jeton invalide ou expiré");
    }

    private void write(HttpServletResponse response, String error, String message) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write(jsonMapper.writeValueAsString(Map.of(
                "timestamp", LocalDateTime.now(),
                "error", error,
                "message", message
        )));
    }
}
