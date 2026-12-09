package com.agile.agile_project.controller;

import org.junit.jupiter.api.Test;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Contrat publie sur /v3/api-docs, utilise pour generer le client du frontend. */
class OpenApiDocIntegrationTest extends AbstractControllerIntegrationTest {

    @Test
    void lesChampsFacultatifsNOntPasDeDefautParasite() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("\"default\":\"\""))))
                .andExpect(content().string(not(containsString("\"default\":null"))))
                .andExpect(jsonPath("$.components.schemas.UserStory.properties.storyPoints.minimum").value(1))
                .andExpect(jsonPath("$.components.schemas.UserStory.properties.storyPoints.default").doesNotExist())
                .andExpect(jsonPath("$.components.schemas.BurndownDayDTO.properties.remaining.default").doesNotExist())
                .andExpect(jsonPath("$.components.schemas.BurndownDTO.properties.unit.enum",
                        hasItem("STORY_POINTS")));
    }
}
