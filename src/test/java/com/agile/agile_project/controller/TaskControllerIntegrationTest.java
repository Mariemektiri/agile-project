package com.agile.agile_project.controller;

import com.agile.agile_project.model.enums.Role;
import com.agile.agile_project.model.enums.TaskStatus;
import com.agile.agile_project.repository.TaskRepository;
import com.agile.agile_project.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class TaskControllerIntegrationTest extends AbstractControllerIntegrationTest {

    @Autowired private TaskRepository taskRepository;
    @Autowired private UserRepository userRepository;

    private long creerTache(String dev) throws Exception {
        String json = mockMvc.perform(post("/api/tasks")
                        .header("Authorization", dev)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Coder\",\"status\":\"TODO\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return idDe(json);
    }

    @Test
    void unDevCreeUneTacheEtChangeSonStatut() throws Exception {
        String dev = bearer("dev", Role.DEV);
        long id = creerTache(dev);

        mockMvc.perform(put("/api/tasks/{id}/status", id)
                        .header("Authorization", dev)
                        .param("status", "IN_PROGRESS"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));

        assertThat(taskRepository.findById(id).orElseThrow().getStatus()).isEqualTo(TaskStatus.IN_PROGRESS);
    }

    @Test
    void unPoNePeutPasChangerLeStatutDUneTache() throws Exception {
        long id = creerTache(bearer("dev", Role.DEV));

        mockMvc.perform(put("/api/tasks/{id}/status", id)
                        .header("Authorization", bearer("po", Role.PO))
                        .param("status", "DONE"))
                .andExpect(status().isForbidden());
    }

    @Test
    void unScrumMasterAffecteUneTacheAUnDevSansExposerSonMotDePasse() throws Exception {
        long taskId = creerTache(bearer("dev", Role.DEV));
        long devId = userRepository.findByUsername("dev").orElseThrow().getId();

        mockMvc.perform(put("/api/tasks/{taskId}/assign/{devId}", taskId, devId)
                        .header("Authorization", bearer("sm", Role.SCRUM_MASTER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.developer.username").value("dev"))
                .andExpect(jsonPath("$.developer.password").doesNotExist());
    }

    @Test
    void affecterUneTacheAUnUtilisateurNonDevRenvoie400() throws Exception {
        long taskId = creerTache(bearer("dev", Role.DEV));
        String sm = bearer("sm", Role.SCRUM_MASTER);
        long smId = userRepository.findByUsername("sm").orElseThrow().getId();

        mockMvc.perform(put("/api/tasks/{taskId}/assign/{devId}", taskId, smId)
                        .header("Authorization", sm))
                .andExpect(status().isBadRequest());

        assertThat(taskRepository.findById(taskId).orElseThrow().getDeveloper()).isNull();
    }
}
