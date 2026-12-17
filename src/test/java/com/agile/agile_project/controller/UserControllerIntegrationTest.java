package com.agile.agile_project.controller;

import com.agile.agile_project.model.enums.Role;
import com.agile.agile_project.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** La gestion des utilisateurs est reservee au Scrum Master, suppression comprise. */
class UserControllerIntegrationTest extends AbstractControllerIntegrationTest {

    @Autowired private UserRepository userRepository;

    private long idDuCompte(String username) {
        return userRepository.findByUsername(username).orElseThrow().getId();
    }

    @Test
    void seulUnScrumMasterPeutSupprimerUnCompte() throws Exception {
        String sm = bearer("sm", Role.SCRUM_MASTER);
        String po = bearer("po", Role.PO);
        String dev = bearer("dev", Role.DEV);
        bearer("cible", Role.DEV);
        long cible = idDuCompte("cible");

        for (String refuse : new String[]{po, dev}) {
            mockMvc.perform(delete("/api/users/{id}", cible).header("Authorization", refuse))
                    .andExpect(status().isForbidden());
        }
        mockMvc.perform(delete("/api/users/{id}", cible)).andExpect(status().isUnauthorized());
        assertThat(userRepository.existsById(cible)).isTrue();

        mockMvc.perform(delete("/api/users/{id}", cible).header("Authorization", sm))
                .andExpect(status().isOk());
        assertThat(userRepository.existsById(cible)).isFalse();
    }
}
