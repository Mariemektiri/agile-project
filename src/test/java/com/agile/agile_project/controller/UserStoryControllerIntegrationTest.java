package com.agile.agile_project.controller;

import com.agile.agile_project.model.Sprint;
import com.agile.agile_project.model.SprintBacklog;
import com.agile.agile_project.model.enums.Role;
import com.agile.agile_project.model.enums.UserStoryStatus;
import com.agile.agile_project.repository.SprintBacklogRepository;
import com.agile.agile_project.repository.SprintRepository;
import com.agile.agile_project.repository.UserStoryRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class UserStoryControllerIntegrationTest extends AbstractControllerIntegrationTest {

    @Autowired private UserStoryRepository userStoryRepository;
    @Autowired private SprintRepository sprintRepository;
    @Autowired private SprintBacklogRepository sprintBacklogRepository;

    private long creerStory(String po) throws Exception {
        String json = mockMvc.perform(post("/api/user-stories")
                        .header("Authorization", po)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Recherche\",\"status\":\"TODO\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Recherche"))
                .andReturn().getResponse().getContentAsString();
        return idDe(json);
    }

    @Test
    void unPoCreeUneStoryEnregistreeEnBase() throws Exception {
        long id = creerStory(bearer("po", Role.PO));

        assertThat(userStoryRepository.findById(id)).isPresent();
    }

    @Test
    void lesStoryPointsSontEnregistresEtOptionnels() throws Exception {
        String po = bearer("po", Role.PO);

        mockMvc.perform(post("/api/user-stories")
                        .header("Authorization", po)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Estimee\",\"status\":\"TODO\",\"storyPoints\":5}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.storyPoints").value(5));

        mockMvc.perform(post("/api/user-stories")
                        .header("Authorization", po)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Non estimee\",\"status\":\"TODO\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.storyPoints").doesNotExist());
    }

    @Test
    void desStoryPointsNulsOuNegatifsRenvoient400() throws Exception {
        String po = bearer("po", Role.PO);

        for (int points : new int[]{0, -2}) {
            mockMvc.perform(post("/api/user-stories")
                            .header("Authorization", po)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"title\":\"Invalide\",\"storyPoints\":" + points + "}"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error").value("VALIDATION_ERROR"));
        }

        assertThat(userStoryRepository.count()).isZero();
    }

    @Test
    void unDevNePeutPasCreerDeStory() throws Exception {
        mockMvc.perform(post("/api/user-stories")
                        .header("Authorization", bearer("dev", Role.DEV))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Interdit\"}"))
                .andExpect(status().isForbidden());

        assertThat(userStoryRepository.count()).isZero();
    }

    @Test
    void sansJetonLAccesEstRefuse() throws Exception {
        mockMvc.perform(get("/api/user-stories")).andExpect(status().isUnauthorized());
    }

    @Test
    void uneStoryInexistanteRenvoie404() throws Exception {
        mockMvc.perform(get("/api/user-stories/999").header("Authorization", bearer("po", Role.PO)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("USER_STORY_NOT_FOUND"));
    }

    @Test
    void passerADoneSansTacheRenvoie400() throws Exception {
        long id = creerStory(bearer("po", Role.PO));

        mockMvc.perform(put("/api/user-stories/{id}/status", id)
                        .header("Authorization", bearer("sm", Role.SCRUM_MASTER))
                        .param("status", "DONE"))
                .andExpect(status().isBadRequest());

        assertThat(userStoryRepository.findById(id).orElseThrow().getStatus())
                .isEqualTo(UserStoryStatus.TODO);
    }

    @Test
    void unPoAppliqueLaPrioriteMoscow() throws Exception {
        String po = bearer("po", Role.PO);
        long id = creerStory(po);

        mockMvc.perform(put("/api/user-stories/{id}/moscow", id)
                        .header("Authorization", po)
                        .param("priority", "MUST"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.moscowPriority").value("MUST"))
                .andExpect(jsonPath("$.priority").value(1));
    }

    @Test
    void unScrumMasterAffecteUneStoryAUnSprint() throws Exception {
        long id = creerStory(bearer("po", Role.PO));
        Sprint sprint = new Sprint();
        sprint.setName("Sprint 1");
        sprint = sprintRepository.save(sprint);
        SprintBacklog backlog = new SprintBacklog();
        backlog.setName("Backlog sprint 1");
        backlog.setSprint(sprint);
        backlog = sprintBacklogRepository.save(backlog);

        mockMvc.perform(put("/api/user-stories/{id}/assign-to-sprint", id)
                        .header("Authorization", bearer("sm", Role.SCRUM_MASTER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sprintId\":%d,\"sprintBacklogId\":%d}".formatted(sprint.getId(), backlog.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sprint.id").value(sprint.getId()))
                .andExpect(jsonPath("$.sprintBacklog.id").value(backlog.getId()));
    }
}
