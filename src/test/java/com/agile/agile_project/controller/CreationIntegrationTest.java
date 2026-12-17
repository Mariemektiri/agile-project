package com.agile.agile_project.controller;

import com.agile.agile_project.model.enums.Role;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Un POST cree toujours un nouvel element : l'"id" envoye par le client est ignore. */
class CreationIntegrationTest extends AbstractControllerIntegrationTest {

    private ResultActions creer(String chemin, String jeton, String corps) throws Exception {
        return mockMvc.perform(post(chemin).header("Authorization", jeton)
                .contentType(MediaType.APPLICATION_JSON).content(corps));
    }

    private void verifieQuUnPostNEcraseRien(String chemin, String table, Role role, String original, String autre)
            throws Exception {
        String jeton = bearer("createur", role);
        long id = idDe(creer(chemin, jeton, original).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
        Map<String, Object> avant = jdbcTemplate.queryForMap("SELECT * FROM " + table + " WHERE id = ?", id);

        long nouvelId = idDe(creer(chemin, jeton, autre.formatted(id)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());

        assertThat(nouvelId).isNotEqualTo(id);
        assertThat(jdbcTemplate.queryForMap("SELECT * FROM " + table + " WHERE id = ?", id)).isEqualTo(avant);
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class)).isEqualTo(2);
    }

    @Test
    void productBacklog() throws Exception {
        verifieQuUnPostNEcraseRien("/api/product-backlogs", "product_backlog", Role.PO,
                "{\"name\":\"original\"}", "{\"id\":%d,\"name\":\"autre\"}");
    }

    @Test
    void epic() throws Exception {
        verifieQuUnPostNEcraseRien("/api/epics", "epic", Role.PO,
                "{\"title\":\"original\",\"description\":\"texte\"}", "{\"id\":%d,\"title\":\"autre\"}");
    }

    @Test
    void sprint() throws Exception {
        verifieQuUnPostNEcraseRien("/api/sprints", "sprint", Role.SCRUM_MASTER,
                "{\"name\":\"original\",\"startDate\":\"2026-03-02\"}", "{\"id\":%d,\"name\":\"autre\"}");
    }

    @Test
    void sprintBacklog() throws Exception {
        verifieQuUnPostNEcraseRien("/api/sprint-backlogs", "sprint_backlog", Role.SCRUM_MASTER,
                "{\"name\":\"original\"}", "{\"id\":%d,\"name\":\"autre\"}");
    }

    @Test
    void tache() throws Exception {
        verifieQuUnPostNEcraseRien("/api/tasks", "task", Role.DEV,
                "{\"title\":\"original\",\"status\":\"TODO\"}", "{\"id\":%d,\"title\":\"autre\",\"status\":\"DONE\"}");
    }

    @Test
    void userStory() throws Exception {
        verifieQuUnPostNEcraseRien("/api/user-stories", "user_story", Role.PO,
                "{\"title\":\"original\",\"status\":\"TODO\",\"storyPoints\":5}",
                "{\"id\":%d,\"title\":\"autre\",\"status\":\"IN_PROGRESS\"}");

        // Chaque creation ouvre l'historique de sa propre story
        assertThat(jdbcTemplate.queryForList(
                "SELECT new_status FROM status_history ORDER BY user_story_id", String.class))
                .isEqualTo(List.of("TODO", "IN_PROGRESS"));
    }

    @Test
    void uneTacheNePeutPasEtreCreeeDejaAffectee() throws Exception {
        bearer("po", Role.PO);
        String dev = bearer("dev", Role.DEV);

        // Ni a un non-developpeur, ni a un developpeur : l'affectation revient au Scrum Master
        for (String username : List.of("po", "dev")) {
            Long id = jdbcTemplate.queryForObject("SELECT id FROM `user` WHERE username = ?", Long.class, username);
            creer("/api/tasks", dev, "{\"title\":\"Coder\",\"developer\":{\"id\":%d}}".formatted(id))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error").value("BUSINESS_RULE_VIOLATION"));
        }

        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM task", Integer.class)).isZero();
    }

    @Test
    void uneStoryNePeutPasEtreCreeeDirectementDone() throws Exception {
        creer("/api/user-stories", bearer("po", Role.PO), "{\"title\":\"Trop vite\",\"status\":\"DONE\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("BUSINESS_RULE_VIOLATION"));

        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM user_story", Integer.class)).isZero();
    }
}
