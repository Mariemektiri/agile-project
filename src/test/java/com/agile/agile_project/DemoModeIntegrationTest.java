package com.agile.agile_project;

import com.agile.agile_project.demo.DemoDataService;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Mode demo, sur une base a part : il efface tout, et ne doit pas toucher celle des autres tests.
 * Le contexte est ferme apres la classe pour arreter sa tache planifiee.
 */
@SpringBootTest(properties = "DEMO_MODE=true")
@AutoConfigureMockMvc
@DirtiesContext
class DemoModeIntegrationTest {

    private static final LocalDateTime MIDI = LocalDateTime.of(2026, 6, 10, 12, 0);

    /** Horloge reglable, pour passer d'un jour a l'autre. */
    static class HorlogeReglable extends Clock {
        private LocalDateTime maintenant = MIDI;

        void regler(LocalDateTime date) {
            maintenant = date;
        }

        @Override
        public ZoneId getZone() {
            return ZoneId.systemDefault();
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return maintenant.atZone(getZone()).toInstant();
        }
    }

    @TestConfiguration
    static class HorlogeConfig {
        @Bean
        @Primary
        HorlogeReglable horlogeReglable() {
            return new HorlogeReglable();
        }
    }

    @DynamicPropertySource
    static void baseDediee(DynamicPropertyRegistry registry) {
        var mysql = AbstractMySqlIntegrationTest.MYSQL;
        registry.add("spring.datasource.url", () -> "jdbc:mysql://" + mysql.getHost() + ":"
                + mysql.getMappedPort(3306) + "/demo_test?createDatabaseIfNotExist=true"
                + "&allowPublicKeyRetrieval=true&useSSL=false");
        registry.add("spring.datasource.username", () -> "root");
        registry.add("spring.datasource.password", mysql::getPassword);
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private DemoDataService demoDataService;
    @Autowired private HorlogeReglable horloge;

    @BeforeEach
    void donneesNeuves() {
        horloge.regler(MIDI);
        jdbcTemplate.update("UPDATE demo_state SET reset_on = '2000-01-01'");
        demoDataService.resetIfStale();
    }

    private int compter(String tableEtCondition) {
        return jdbcTemplate.queryForObject("SELECT COUNT(*) FROM " + tableEtCondition, Integer.class);
    }

    private String connexion(String username) throws Exception {
        return "Bearer " + mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"%s\",\"password\":\"Demo#2026\"}".formatted(username)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    @Test
    void lesTroisComptesEtLesDonneesSontCrees() throws Exception {
        assertThat(jdbcTemplate.queryForList("SELECT username, role FROM `user` ORDER BY id")).isEqualTo(List.of(
                Map.of("username", "camille.po", "role", "PO"),
                Map.of("username", "julien.sm", "role", "SCRUM_MASTER"),
                Map.of("username", "sarah.dev", "role", "DEV")));
        for (String username : List.of("camille.po", "julien.sm", "sarah.dev")) {
            connexion(username);
        }
        assertThat(compter("product_backlog")).isEqualTo(1);
        assertThat(compter("epic")).isEqualTo(3);
        assertThat(compter("user_story")).isEqualTo(16);
        assertThat(compter("user_story WHERE story_points IS NULL")).isZero();
        assertThat(compter("sprint WHERE '2026-06-10' BETWEEN start_date AND end_date")).isEqualTo(1);
        // Les donnees respectent les regles metier
        assertThat(compter("user_story s WHERE status = 'DONE' AND NOT EXISTS "
                + "(SELECT 1 FROM task t WHERE t.user_story_id = s.id)")).isZero();
        assertThat(compter("status_history WHERE changed_at > '2026-06-10 12:00:00'")).isZero();
    }

    @Test
    void leBurndownDuSprintEnCoursAPlusieursJoursDHistorique() throws Exception {
        Long sprintId = jdbcTemplate.queryForObject(
                "SELECT id FROM sprint WHERE '2026-06-10' BETWEEN start_date AND end_date", Long.class);

        String json = mockMvc.perform(get("/api/sprints/{id}/burndown", sprintId)
                        .header("Authorization", connexion("sarah.dev")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unit").value("STORY_POINTS"))
                .andExpect(jsonPath("$.total").value(26))
                .andReturn().getResponse().getContentAsString();

        // Sprint du 4 au 17 juin : 8 points finis le 6, 3 le 8, 3 le 9
        List<Integer> restant = JsonPath.read(json, "$.days[*].remaining");
        assertThat(restant.subList(0, 7)).containsExactly(26, 26, 18, 18, 15, 12, 12);
        assertThat(restant.subList(7, 14)).containsOnlyNulls();
    }

    @Test
    void lesModificationsDesVisiteursDisparaissentA3Heures() {
        jdbcTemplate.update("INSERT INTO product_backlog (name) VALUES ('ajout')");
        jdbcTemplate.update("UPDATE `user` SET password = 'casse'");
        var lendemain = MIDI.toLocalDate().plusDays(1);

        horloge.regler(lendemain.atTime(2, 59));
        assertThat(demoDataService.resetIfStale()).isFalse();
        assertThat(compter("product_backlog")).isEqualTo(2);

        horloge.regler(lendemain.atTime(3, 0));
        assertThat(demoDataService.resetIfStale()).isTrue();
        assertThat(compter("product_backlog")).isEqualTo(1);
        assertThat(compter("`user` WHERE password = 'casse'")).isZero();
        assertThat(compter("sprint WHERE end_date = '2026-06-18'")).isEqualTo(1); // le sprint reste en cours
        assertThat(compter("status_history WHERE changed_at > '2026-06-11 03:00:00'")).isZero();

        assertThat(demoDataService.resetIfStale()).isFalse(); // une seule fois par jour
    }

    @Test
    void laReinitialisationNeRendPasDeGenerationsPayantes() {
        jdbcTemplate.update("INSERT INTO generation_usage VALUES ('2026-06-11', 'total', 30)");

        horloge.regler(MIDI.toLocalDate().plusDays(1).atTime(3, 0));
        assertThat(demoDataService.resetIfStale()).isTrue();

        assertThat(compter("generation_usage WHERE used = 30")).isEqualTo(1);
    }

    private void verifieRefusDemo(MockHttpServletRequestBuilder requete) throws Exception {
        mockMvc.perform(requete.contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"intrus\",\"password\":\"x\",\"role\":\"SCRUM_MASTER\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("DEMO_MODE"));
    }

    @Test
    void niLesComptesNiLesDonneesNePeuventEtreSupprimes() throws Exception {
        String sm = connexion("julien.sm");
        String po = connexion("camille.po");
        Long compte = jdbcTemplate.queryForObject("SELECT MIN(id) FROM `user`", Long.class);
        Long projet = jdbcTemplate.queryForObject("SELECT MIN(id) FROM product_backlog", Long.class);

        verifieRefusDemo(post("/api/auth/register"));
        verifieRefusDemo(post("/api/users").header("Authorization", sm));
        verifieRefusDemo(delete("/api/users/{id}", compte).header("Authorization", sm));
        verifieRefusDemo(delete("/api/product-backlogs/{id}", projet).header("Authorization", po));

        assertThat(compter("`user`")).isEqualTo(3);
        assertThat(compter("product_backlog")).isEqualTo(1);
    }

    @Test
    void unVisiteurPeutCreerUneStoryEtDeplacerUneTache() throws Exception {
        mockMvc.perform(post("/api/user-stories").header("Authorization", connexion("camille.po"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"Essai\",\"status\":\"TODO\"}"))
                .andExpect(status().isOk());
        Long tache = jdbcTemplate.queryForObject("SELECT MIN(id) FROM task WHERE status = 'TODO'", Long.class);
        mockMvc.perform(put("/api/tasks/{id}/status", tache).param("status", "IN_PROGRESS")
                        .header("Authorization", connexion("sarah.dev")))
                .andExpect(status().isOk());
    }

    @Test
    void leModeDemoRefuseUneBaseQuiContientDejaDesDonnees() {
        jdbcTemplate.update("UPDATE demo_state SET reset_on = NULL");

        assertThatThrownBy(() -> demoDataService.resetIfStale())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("DEMO_MODE refusé");
        assertThat(compter("user_story")).isEqualTo(16);
    }

    @Test
    void laPageDeConnexionAfficheLesMemesIdentifiants() throws Exception {
        String data = Files.readString(Path.of("src/main/resources/demo/demo-data.json"));
        String page = Files.readString(Path.of("frontend/src/lib/demo.ts"));

        String motDePasse = JsonPath.read(data, "$.password");
        List<String> usernames = JsonPath.read(data, "$.accounts[*].username");
        assertThat(page).contains("\"" + motDePasse + "\"");
        assertThat(usernames).hasSize(3).allSatisfy(u -> assertThat(page).contains("\"" + u + "\""));
    }
}
