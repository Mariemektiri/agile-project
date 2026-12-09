package com.agile.agile_project.controller;

import com.agile.agile_project.model.enums.Role;
import com.agile.agile_project.repository.UserRepository;
import com.agile.agile_project.security.JwtUtil;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class AuthControllerIntegrationTest extends AbstractControllerIntegrationTest {

    @Autowired private UserRepository userRepository;
    @Autowired private JwtUtil jwtUtil;

    @Test
    void inscriptionPuisLoginRenvoieUnJwtPourCetUtilisateur() throws Exception {
        String header = bearer("bob", Role.DEV);

        assertThat(jwtUtil.extractUsername(header.substring("Bearer ".length()))).isEqualTo("bob");
        assertThat(userRepository.findByUsername("bob").orElseThrow().getPassword())
                .isNotEqualTo("pass1234");
    }

    @Test
    void loginAvecMauvaisMotDePasseEstRefuse() throws Exception {
        bearer("carol", Role.PO);

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"carol\",\"password\":\"mauvais\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginAvecUtilisateurInconnuEstRefuse() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"inconnu\",\"password\":\"x\"}"))
                .andExpect(status().isUnauthorized());
    }
}
