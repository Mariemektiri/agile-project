package com.agile.agile_project.controller;

import com.agile.agile_project.generation.GeneratedUserStory;
import com.agile.agile_project.generation.GenerationUnavailableException;
import com.agile.agile_project.generation.UserStoryGenerator;
import com.agile.agile_project.model.enums.Role;
import com.agile.agile_project.repository.UserStoryRepository;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Endpoint de generation avec un client LLM simule (aucun appel externe). */
class UserStoryGenerationControllerIntegrationTest extends AbstractControllerIntegrationTest {

    @MockitoBean
    private UserStoryGenerator generator;

    @Autowired
    private UserStoryRepository userStoryRepository;

    private static final String CORPS = "{\"description\":\"Les membres doivent pouvoir se connecter\"}";

    @Test
    void unPoRecoitDesSuggestionsARelireEtRienNEstEnregistre() throws Exception {
        Mockito.when(generator.name()).thenReturn("modele-simule");
        Mockito.when(generator.generate(anyString())).thenReturn(List.of(
                new GeneratedUserStory("Connexion", "En tant que membre, je veux me connecter", "Refus si mot de passe faux")));

        mockMvc.perform(post("/api/user-stories/generate")
                        .header("Authorization", bearer("po", Role.PO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(CORPS))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.source").value("LLM"))
                .andExpect(jsonPath("$.generator").value("modele-simule"))
                .andExpect(jsonPath("$.reviewRequired").value(true))
                .andExpect(jsonPath("$.stories[0].title").value("Connexion"));

        assertThat(userStoryRepository.count()).isZero();
        Mockito.verify(generator).generate("Les membres doivent pouvoir se connecter");
    }

    @Test
    void laQuatriemeGenerationPayanteDuJourRenvoie429() throws Exception {
        jdbcTemplate.update("DELETE FROM generation_usage");
        Mockito.when(generator.isConfigured()).thenReturn(true);
        Mockito.when(generator.name()).thenReturn("modele-simule");
        String po = bearer("po", Role.PO);

        for (int attendu : new int[] {200, 200, 200, 429}) {
            mockMvc.perform(post("/api/user-stories/generate").header("Authorization", po)
                            .contentType(MediaType.APPLICATION_JSON).content(CORPS))
                    .andExpect(status().is(attendu));
        }
        Mockito.verify(generator, Mockito.times(3)).generate(anyString());
    }

    @Test
    void unDevNePeutPasGenererDeStories() throws Exception {
        mockMvc.perform(post("/api/user-stories/generate")
                        .header("Authorization", bearer("dev", Role.DEV))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(CORPS))
                .andExpect(status().isForbidden());

        Mockito.verifyNoInteractions(generator);
    }

    @Test
    void uneDescriptionVideRenvoie400() throws Exception {
        mockMvc.perform(post("/api/user-stories/generate")
                        .header("Authorization", bearer("po", Role.PO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"description\":\"  \"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void sansModeDeSecoursUnePanneDuLlmRenvoie503() throws Exception {
        Mockito.when(generator.generate(anyString())).thenThrow(new GenerationUnavailableException("panne simulee"));

        mockMvc.perform(post("/api/user-stories/generate")
                        .header("Authorization", bearer("po", Role.PO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(CORPS))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.error").value("GENERATION_UNAVAILABLE"));
    }
}
