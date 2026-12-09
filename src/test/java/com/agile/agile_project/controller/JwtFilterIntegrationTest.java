package com.agile.agile_project.controller;

import com.agile.agile_project.model.enums.Role;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;

import java.util.Date;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class JwtFilterIntegrationTest extends AbstractControllerIntegrationTest {

    // Même clé que JwtUtil : permet de fabriquer un jeton correctement signé mais expiré.
    private static final byte[] SECRET = "secretKeyAgileProjectsecretKeyAgileProject".getBytes();

    private static String token(String username, Date expiration) {
        return Jwts.builder()
                .setSubject(username)
                .claim("role", "PO")
                .setIssuedAt(new Date(expiration.getTime() - 3_600_000))
                .setExpiration(expiration)
                .signWith(Keys.hmacShaKeyFor(SECRET), SignatureAlgorithm.HS256)
                .compact();
    }

    private void expectInvalidToken(String authorization) throws Exception {
        mockMvc.perform(get("/api/product-backlogs").header("Authorization", authorization))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("INVALID_TOKEN"));
    }

    @Test
    void jetonExpireRenvoie401() throws Exception {
        bearer("jwt_expire", Role.PO);
        expectInvalidToken("Bearer " + token("jwt_expire", new Date(System.currentTimeMillis() - 60_000)));
    }

    @Test
    void jetonAlteresRenvoie401() throws Exception {
        String valid = bearer("jwt_altere", Role.PO);
        expectInvalidToken(valid.substring(0, valid.length() - 2) + "xx");
    }

    @Test
    void jetonMalFormeRenvoie401() throws Exception {
        expectInvalidToken("Bearer pas-un-jwt");
    }

    @Test
    void jetonDUtilisateurInconnuRenvoie401() throws Exception {
        expectInvalidToken("Bearer " + token("jamais_inscrit", new Date(System.currentTimeMillis() + 60_000)));
    }

    @Test
    void jetonValideResteAccepte() throws Exception {
        mockMvc.perform(get("/api/product-backlogs").header("Authorization", bearer("jwt_valide", Role.PO)))
                .andExpect(status().isOk());
    }

    @Test
    void sansJetonLeComportementNeChangePas() throws Exception {
        mockMvc.perform(get("/api/product-backlogs")).andExpect(status().isForbidden());
    }
}
