package com.agile.agile_project.controller;

import com.agile.agile_project.model.enums.Role;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Ce que le profil prod rend public, et ce qu'il ferme. */
@ActiveProfiles("prod")
class ProductionProfileIntegrationTest extends AbstractControllerIntegrationTest {

    @Autowired private Environment environment;

    @Test
    void laSanteEstPubliqueSansDetail() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.components").doesNotExist());
    }

    @Test
    void lesMetriquesEtLaConsoleH2SontFermeesMemeAvecUnJeton() throws Exception {
        String sm = bearer("sm", Role.SCRUM_MASTER);

        for (String chemin : List.of("/actuator/prometheus", "/actuator/metrics", "/actuator/env", "/h2-console")) {
            mockMvc.perform(get(chemin).header("Authorization", sm)).andExpect(status().isNotFound());
        }
        assertThat(environment.getProperty("spring.h2.console.enabled")).isEqualTo("false");
    }

    @Test
    void swaggerUiEstEnLectureSeule() throws Exception {
        mockMvc.perform(get("/v3/api-docs/swagger-config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.supportedSubmitMethods").isEmpty());
    }

    @Test
    void aucuneOrigineExterneNEstAutorisee() throws Exception {
        // Le navigateur ne parle qu'au frontend : l'API n'envoie aucun en-tete CORS
        mockMvc.perform(options("/api/epics")
                        .header("Origin", "https://autre-site.example")
                        .header("Access-Control-Request-Method", "POST"))
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }

    @Test
    void sansCleLaGenerationEstGratuiteEtAvecUneCleElleUtiliseHaiku() throws Exception {
        assertThat(environment.getProperty("story-generation.model")).isEqualTo("claude-haiku-5-5");

        mockMvc.perform(post("/api/user-stories/generate").header("Authorization", bearer("po", Role.PO))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"description\":\"Les membres doivent pouvoir se connecter\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.source").value("FALLBACK"));
    }

    @Test
    void lesSecretsNOntPasDeValeurParDefaut() throws Exception {
        assertThat(Files.readAllLines(Path.of("src/main/resources/application-prod.properties")))
                .contains("spring.datasource.url=${DB_URL}",
                        "spring.datasource.username=${DB_USERNAME}",
                        "spring.datasource.password=${DB_PASSWORD}");
    }
}
