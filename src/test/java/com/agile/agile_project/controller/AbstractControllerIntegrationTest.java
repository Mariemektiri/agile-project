package com.agile.agile_project.controller;

import com.agile.agile_project.AbstractMySqlIntegrationTest;
import com.agile.agile_project.model.enums.Role;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Base des tests de controleurs : requetes HTTP simulees a travers toute la chaine
 * (filtre JWT, Spring Security, controleur, service, MySQL).
 */
@AutoConfigureMockMvc
abstract class AbstractControllerIntegrationTest extends AbstractMySqlIntegrationTest {

    @Autowired
    protected MockMvc mockMvc;

    /** Inscrit un utilisateur via l'API puis renvoie l'en-tete Authorization obtenu au login. */
    protected String bearer(String username, Role role) throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","email":"%s@example.com","password":"pass1234","role":"%s"}
                                """.formatted(username, username, role)))
                .andExpect(status().isOk());

        String token = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"%s","password":"pass1234"}
                                """.formatted(username)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        return "Bearer " + token;
    }

    /** Extrait l'identifiant "id" d'une reponse JSON simple. */
    protected static long idDe(String json) {
        return ((Number) com.jayway.jsonpath.JsonPath.read(json, "$.id")).longValue();
    }
}
