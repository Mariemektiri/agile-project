package com.agile.agile_project.controller;

import com.agile.agile_project.model.enums.Role;
import com.agile.agile_project.repository.UserRepository;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import java.nio.charset.StandardCharsets;
import java.util.Date;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Reponses 401 et 403 de la chaine de securite. */
class JwtFilterIntegrationTest extends AbstractControllerIntegrationTest {

    @Value("${JWT_SECRET}") private String secret;
    @Autowired private UserRepository userRepository;

    /** Jeton correctement signe avec la cle de l'application, a la date d'expiration voulue. */
    private String jeton(String username, long expireDansMs) {
        return Jwts.builder()
                .subject(username)
                .expiration(new Date(System.currentTimeMillis() + expireDansMs))
                .signWith(Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8)), Jwts.SIG.HS256)
                .compact();
    }

    private void verifie401(ResultActions reponse, String erreur, String message) throws Exception {
        reponse.andExpect(status().isUnauthorized())
                .andExpect(header().string("WWW-Authenticate", "Bearer"))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.error").value(erreur))
                .andExpect(jsonPath("$.message").value(message));
    }

    private void verifieJetonRefuse(String authorization) throws Exception {
        verifie401(mockMvc.perform(get("/api/product-backlogs").header("Authorization", authorization)),
                "INVALID_TOKEN", "Jeton invalide ou expiré");
    }

    @Test
    void unJetonExpireRenvoie401() throws Exception {
        bearer("po", Role.PO);
        verifieJetonRefuse("Bearer " + jeton("po", -60_000));
    }

    @Test
    void unJetonAltereRenvoie401() throws Exception {
        String[] parties = bearer("po", Role.PO).split("\\.");
        String signature = (parties[2].startsWith("A") ? "B" : "A") + parties[2].substring(1);
        verifieJetonRefuse(parties[0] + "." + parties[1] + "." + signature);
    }

    @Test
    void unJetonMalFormeOuVideRenvoie401() throws Exception {
        verifieJetonRefuse("Bearer pas-un-jwt");
        verifieJetonRefuse("Bearer ");
    }

    @Test
    void leJetonDUnCompteSupprimeRenvoie401() throws Exception {
        String po = bearer("po", Role.PO);
        userRepository.deleteAll();
        verifieJetonRefuse(po);
    }

    @Test
    void unJetonValideEstAccepte() throws Exception {
        bearer("po", Role.PO);
        mockMvc.perform(get("/api/product-backlogs").header("Authorization", "Bearer " + jeton("po", 60_000)))
                .andExpect(status().isOk());
    }

    @Test
    void sansJetonRenvoie401() throws Exception {
        verifie401(mockMvc.perform(get("/api/product-backlogs")), "UNAUTHORIZED", "Authentification requise");
    }

    @Test
    void unRoleInsuffisantRenvoieToujours403() throws Exception {
        String dev = bearer("dev", Role.DEV);

        // Regle de SecurityConfig
        mockMvc.perform(post("/api/product-backlogs").header("Authorization", dev)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Interdit\"}"))
                .andExpect(status().isForbidden());
        // Regle @PreAuthorize du controleur
        mockMvc.perform(get("/api/epics").header("Authorization", dev))
                .andExpect(status().isForbidden());
    }
}
