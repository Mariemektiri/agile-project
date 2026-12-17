package com.agile.agile_project.controller;

import com.agile.agile_project.model.User;
import com.agile.agile_project.model.enums.Role;
import com.agile.agile_project.repository.UserRepository;
import com.agile.agile_project.security.JwtUtil;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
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

    private static String inscription(String username, String motDePasse) {
        return """
                {"username":"%s","email":"x@example.com","password":"%s","role":"DEV"}
                """.formatted(username, motDePasse);
    }

    @Test
    void sInscrireAvecUnNomDejaPrisRenvoie409EtNeChangePasLeCompteExistant() throws Exception {
        bearer("dora", Role.PO);

        for (String nom : List.of("dora", "DORA")) { // MySQL compare sans tenir compte de la casse
            mockMvc.perform(post("/api/auth/register")
                            .contentType(MediaType.APPLICATION_JSON).content(inscription(nom, "autre")))
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.timestamp").isString())
                    .andExpect(jsonPath("$.error").value("USERNAME_ALREADY_TAKEN"));
        }

        assertThat(userRepository.count()).isEqualTo(1);
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"dora\",\"password\":\"pass1234\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void unScrumMasterNePeutPasCreerUnUtilisateurAvecUnNomDejaPris() throws Exception {
        String sm = bearer("sm", Role.SCRUM_MASTER);

        mockMvc.perform(post("/api/users").header("Authorization", sm)
                        .contentType(MediaType.APPLICATION_JSON).content(inscription("sm", "autre")))
                .andExpect(status().isConflict());
    }

    @Test
    void desInscriptionsSimultaneesNeCreentQuUnCompte() throws Exception {
        int nombre = 4;
        CountDownLatch depart = new CountDownLatch(1);
        List<Integer> statuts = new ArrayList<>();

        var executor = Executors.newFixedThreadPool(nombre);

        try {
            List<Future<Integer>> reponses = new ArrayList<>();
            for (int i = 0; i < nombre; i++) {
                reponses.add(executor.submit(() -> {
                    depart.await();
                    return mockMvc.perform(post("/api/auth/register")
                                    .contentType(MediaType.APPLICATION_JSON).content(inscription("eve", "pass1234")))
                            .andReturn().getResponse().getStatus();
                }));
            }
            depart.countDown();
            for (Future<Integer> reponse : reponses) {
                statuts.add(reponse.get());
            }
        } finally {
            executor.shutdownNow();
        }

        assertThat(statuts).containsExactlyInAnyOrder(200, 409, 409, 409);
        assertThat(userRepository.count()).isEqualTo(1);
    }

    /** Un "id" dans le corps ne doit jamais designer un compte existant a ecraser. */
    private void verifieQueLIdEstIgnore(MockHttpServletRequestBuilder requete) throws Exception {
        User victime = userRepository.findByUsername("victime").orElseThrow();

        mockMvc.perform(requete.contentType(MediaType.APPLICATION_JSON).content("""
                        {"id":%d,"username":"intrus","email":"i@example.com","password":"intrus","role":"DEV"}
                        """.formatted(victime.getId())))
                .andExpect(status().isOk());

        User apres = userRepository.findById(victime.getId()).orElseThrow();
        assertThat(apres).usingRecursiveComparison().isEqualTo(victime);
        assertThat(userRepository.findByUsername("intrus").orElseThrow().getId()).isNotEqualTo(victime.getId());
    }

    @Test
    void lInscriptionNePeutPasEcraserUnCompteExistant() throws Exception {
        bearer("victime", Role.SCRUM_MASTER);
        verifieQueLIdEstIgnore(post("/api/auth/register"));
    }

    @Test
    void laCreationParUnScrumMasterNePeutPasEcraserUnCompteExistant() throws Exception {
        String sm = bearer("victime", Role.SCRUM_MASTER);
        verifieQueLIdEstIgnore(post("/api/users").header("Authorization", sm));
    }
}
