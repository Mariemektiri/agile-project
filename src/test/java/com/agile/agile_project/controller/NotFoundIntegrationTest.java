package com.agile.agile_project.controller;

import com.agile.agile_project.model.enums.Role;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Une ressource inexistante renvoie 404 au format de GlobalExceptionHandler, jamais 500. */
class NotFoundIntegrationTest extends AbstractControllerIntegrationTest {

    private void verifie404(MockHttpServletRequestBuilder requete, String jeton, String erreur) throws Exception {
        mockMvc.perform(requete.header("Authorization", jeton))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.timestamp").isString())
                .andExpect(jsonPath("$.error").value(erreur))
                .andExpect(jsonPath("$.message").isNotEmpty());
    }

    @Test
    void tacheInexistante() throws Exception {
        String sm = bearer("sm", Role.SCRUM_MASTER);
        verifie404(put("/api/tasks/999/status").param("status", "DONE"), bearer("dev", Role.DEV), "TASK_NOT_FOUND");
        verifie404(put("/api/tasks/999/assign/1"), sm, "TASK_NOT_FOUND");
        verifie404(delete("/api/tasks/999"), sm, "TASK_NOT_FOUND");
    }

    @Test
    void epicInexistant() throws Exception {
        String po = bearer("po", Role.PO);
        verifie404(get("/api/epics/999"), po, "EPIC_NOT_FOUND");
        verifie404(delete("/api/epics/999"), po, "EPIC_NOT_FOUND");
    }

    @Test
    void productBacklogInexistant() throws Exception {
        String po = bearer("po", Role.PO);
        verifie404(get("/api/product-backlogs/999"), po, "PRODUCT_BACKLOG_NOT_FOUND");
        verifie404(delete("/api/product-backlogs/999"), po, "PRODUCT_BACKLOG_NOT_FOUND");
    }

    @Test
    void sprintBacklogInexistant() throws Exception {
        verifie404(get("/api/sprint-backlogs/999"), bearer("po", Role.PO), "SPRINT_BACKLOG_NOT_FOUND");
    }
}
