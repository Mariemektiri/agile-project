package com.agile.agile_project.controller;

import com.agile.agile_project.model.Sprint;
import com.agile.agile_project.model.StatusHistory;
import com.agile.agile_project.model.UserStory;
import com.agile.agile_project.model.enums.Role;
import com.agile.agile_project.model.enums.UserStoryStatus;
import com.agile.agile_project.repository.SprintRepository;
import com.agile.agile_project.repository.StatusHistoryRepository;
import com.agile.agile_project.repository.UserStoryRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

import static com.agile.agile_project.model.enums.UserStoryStatus.DONE;
import static com.agile.agile_project.model.enums.UserStoryStatus.IN_PROGRESS;
import static com.agile.agile_project.model.enums.UserStoryStatus.TODO;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Historique des statuts et burndown a travers toute la chaine (HTTP, securite, service, MySQL),
 * avec une horloge fixee au jeudi 2026-03-05 12:00 UTC.
 * Le scenario et son resultat attendu sont ceux de BurndownCalculatorTest (calcul a la main).
 */
class BurndownIntegrationTest extends AbstractControllerIntegrationTest {

    static final Instant NOW = Instant.parse("2026-03-05T12:00:00Z");

    @TestConfiguration
    static class HorlogeFixe {
        @Bean
        @Primary
        Clock horlogeFixe() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }
    }

    @Autowired private SprintRepository sprintRepository;
    @Autowired private UserStoryRepository userStoryRepository;
    @Autowired private StatusHistoryRepository statusHistoryRepository;

    // ================= HISTORIQUE =================

    @Test
    void chaqueChangementDeStatutEstHistoriseAvecLUtilisateurEtLaDate() throws Exception {
        String json = mockMvc.perform(post("/api/user-stories")
                        .header("Authorization", bearer("po_h", Role.PO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Historisee\",\"status\":\"TODO\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        long id = idDe(json);

        String sm = bearer("sm_h", Role.SCRUM_MASTER);
        mockMvc.perform(put("/api/user-stories/{id}/status", id)
                        .header("Authorization", sm).param("status", "IN_PROGRESS"))
                .andExpect(status().isOk());
        // Meme statut : pas de nouvelle ligne
        mockMvc.perform(put("/api/user-stories/{id}/status", id)
                        .header("Authorization", sm).param("status", "IN_PROGRESS"))
                .andExpect(status().isOk());

        List<StatusHistory> history = statusHistoryRepository.findByUserStoryIdOrderByChangedAtAscIdAsc(id);
        LocalDateTime expectedAt = LocalDateTime.of(2026, 3, 5, 12, 0);

        assertThat(history).hasSize(2);
        assertThat(history.get(0).getOldStatus()).isNull();
        assertThat(history.get(0).getNewStatus()).isEqualTo(TODO);
        assertThat(history.get(0).getChangedBy()).isEqualTo("po_h");
        assertThat(history.get(0).getChangedAt()).isEqualTo(expectedAt);
        assertThat(history.get(1).getOldStatus()).isEqualTo(TODO);
        assertThat(history.get(1).getNewStatus()).isEqualTo(IN_PROGRESS);
        assertThat(history.get(1).getChangedBy()).isEqualTo("sm_h");
        assertThat(history.get(1).getChangedAt()).isEqualTo(expectedAt);
    }

    @Test
    void unChangementRefuseNEstPasHistorise() throws Exception {
        long id = storyEnBase(null, TODO, null).getId();

        mockMvc.perform(put("/api/user-stories/{id}/status", id)
                        .header("Authorization", bearer("sm_r", Role.SCRUM_MASTER)).param("status", "DONE"))
                .andExpect(status().isBadRequest());

        assertThat(statusHistoryRepository.findByUserStoryIdOrderByChangedAtAscIdAsc(id)).isEmpty();
    }

    // ================= BURNDOWN =================

    private Sprint sprint(LocalDate start, LocalDate end) {
        Sprint sprint = new Sprint();
        sprint.setName("Sprint burndown");
        sprint.setStartDate(start);
        sprint.setEndDate(end);
        return sprintRepository.save(sprint);
    }

    private UserStory storyEnBase(Sprint sprint, UserStoryStatus status, Integer points) {
        UserStory us = new UserStory();
        us.setTitle("Story");
        us.setStatus(status);
        us.setStoryPoints(points);
        us.setSprint(sprint);
        return userStoryRepository.save(us);
    }

    private void historique(UserStory us, UserStoryStatus from, UserStoryStatus to, int day, int hour) {
        statusHistoryRepository.save(new StatusHistory(us.getId(), from, to,
                LocalDateTime.of(2026, 3, day, hour, 0), "sm"));
    }

    /** Scenario de reference : total 11, restant 11/6/5/3/vide, ideal 11/8.25/5.5/2.75/0. */
    private long scenarioDeReference() {
        Sprint sprint = sprint(LocalDate.of(2026, 3, 2), LocalDate.of(2026, 3, 6));

        UserStory a = storyEnBase(sprint, DONE, 5);
        historique(a, TODO, IN_PROGRESS, 2, 10);
        historique(a, IN_PROGRESS, DONE, 3, 16);

        UserStory b = storyEnBase(sprint, DONE, 3);
        historique(b, TODO, DONE, 5, 9);

        UserStory c = storyEnBase(sprint, IN_PROGRESS, null);
        historique(c, TODO, DONE, 4, 11);
        historique(c, DONE, IN_PROGRESS, 5, 14);

        storyEnBase(sprint, TODO, 2);          // D : jamais changee
        storyEnBase(sprint, DONE, 8);          // E : DONE sans historique -> exclue
        storyEnBase(null, TODO, 13);           // hors sprint : ignoree

        return sprint.getId();
    }

    @Test
    void leBurndownCorrespondAuCalculALaMain() throws Exception {
        long sprintId = scenarioDeReference();
        long storyE = userStoryRepository.findBySprintId(sprintId).stream()
                .filter(s -> Integer.valueOf(8).equals(s.getStoryPoints()))
                .findFirst().orElseThrow().getId();

        mockMvc.perform(get("/api/sprints/{id}/burndown", sprintId)
                        .header("Authorization", bearer("dev_b", Role.DEV)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sprintId").value(sprintId))
                .andExpect(jsonPath("$.startDate").value("2026-03-02"))
                .andExpect(jsonPath("$.endDate").value("2026-03-06"))
                .andExpect(jsonPath("$.unit").value("STORY_POINTS"))
                .andExpect(jsonPath("$.total").value(11))
                .andExpect(jsonPath("$.excludedStoryIds", contains((int) storyE)))
                .andExpect(jsonPath("$.days[*].date").value(contains(
                        "2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05", "2026-03-06")))
                .andExpect(jsonPath("$.days[0].remaining").value(11))
                .andExpect(jsonPath("$.days[1].remaining").value(6))
                .andExpect(jsonPath("$.days[2].remaining").value(5))
                .andExpect(jsonPath("$.days[3].remaining").value(3))
                .andExpect(jsonPath("$.days[4].remaining").value(nullValue()))
                .andExpect(jsonPath("$.days[*].ideal").value(contains(11.0, 8.25, 5.5, 2.75, 0.0)));
    }

    @Test
    void leBurndownEstAccessibleATousLesRolesAuthentifies() throws Exception {
        long sprintId = scenarioDeReference();

        for (Role role : Role.values()) {
            mockMvc.perform(get("/api/sprints/{id}/burndown", sprintId)
                            .header("Authorization", bearer("u_" + role.name().toLowerCase(), role)))
                    .andExpect(status().isOk());
        }
        mockMvc.perform(get("/api/sprints/{id}/burndown", sprintId))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void lesAutresRoutesDesSprintsRestentReserveesAuScrumMaster() throws Exception {
        long sprintId = sprint(LocalDate.of(2026, 3, 2), LocalDate.of(2026, 3, 6)).getId();

        mockMvc.perform(get("/api/sprints/{id}", sprintId)
                        .header("Authorization", bearer("dev_s", Role.DEV)))
                .andExpect(status().isForbidden());
    }

    @Test
    void unSprintInconnuRenvoie404() throws Exception {
        mockMvc.perform(get("/api/sprints/999/burndown")
                        .header("Authorization", bearer("sm_404", Role.SCRUM_MASTER)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("SPRINT_NOT_FOUND"));
    }

    @Test
    void unSprintSansDatesRenvoie400() throws Exception {
        long sprintId = sprint(null, null).getId();

        mockMvc.perform(get("/api/sprints/{id}/burndown", sprintId)
                        .header("Authorization", bearer("sm_400", Role.SCRUM_MASTER)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("BUSINESS_RULE_VIOLATION"));
    }
}
