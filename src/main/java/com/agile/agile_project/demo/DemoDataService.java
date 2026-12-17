package com.agile.agile_project.demo;

import com.agile.agile_project.model.Epic;
import com.agile.agile_project.model.ProductBacklog;
import com.agile.agile_project.model.Sprint;
import com.agile.agile_project.model.SprintBacklog;
import com.agile.agile_project.model.StatusHistory;
import com.agile.agile_project.model.Task;
import com.agile.agile_project.model.User;
import com.agile.agile_project.model.UserStory;
import com.agile.agile_project.model.enums.Role;
import com.agile.agile_project.model.enums.UserStoryStatus;
import jakarta.persistence.EntityManager;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.io.InputStream;
import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Remplace toute la base par les donnees de demonstration, une fois par jour. */
@Service
@ConditionalOnProperty(name = "DEMO_MODE", havingValue = "true")
public class DemoDataService {

    /** Une journee de demo commence a 3 h : la reinitialisation a lieu la nuit. */
    private static final int RESET_HOUR = 3;

    /** Des tables enfants vers les tables parentes, pour respecter les cles etrangeres. */
    private static final List<String> TABLES = List.of("status_history", "task", "user_story", "epic",
            "sprint_backlog", "sprint", "product_backlog", "`user`");

    private final JdbcTemplate jdbcTemplate;
    private final EntityManager entityManager;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;
    private final DemoData data;

    public DemoDataService(JdbcTemplate jdbcTemplate, EntityManager entityManager, PasswordEncoder passwordEncoder,
                           Clock clock, JsonMapper jsonMapper) throws IOException {
        this.jdbcTemplate = jdbcTemplate;
        this.entityManager = entityManager;
        this.passwordEncoder = passwordEncoder;
        this.clock = clock;
        try (InputStream json = new ClassPathResource("demo/demo-data.json").getInputStream()) {
            this.data = jsonMapper.readValue(json, DemoData.class);
        }
    }

    /** Reinitialise si la derniere fois date d'une journee de demo precedente. Renvoie vrai si c'est fait. */
    @Transactional
    public boolean resetIfStale() {
        refuserUneBaseQuiNEstPasUneDemo();

        LocalDateTime now = LocalDateTime.now(clock);
        LocalDate demoDay = now.minusHours(RESET_HOUR).toLocalDate();
        // La mise a jour verrouille la ligne : deux instances ne peuvent pas reinitialiser en meme temps
        int stale = jdbcTemplate.update(
                "UPDATE demo_state SET reset_on = ? WHERE id = 1 AND (reset_on IS NULL OR reset_on < ?)",
                demoDay, demoDay);
        if (stale == 0) {
            return false;
        }
        TABLES.forEach(table -> jdbcTemplate.update("DELETE FROM " + table));
        insert(now);
        return true;
    }

    /** Le mode demo efface tout : il ne doit jamais s'activer par erreur sur de vraies donnees. */
    private void refuserUneBaseQuiNEstPasUneDemo() {
        boolean jamaisInitialisee = Boolean.TRUE.equals(jdbcTemplate.queryForObject(
                "SELECT reset_on IS NULL FROM demo_state WHERE id = 1", Boolean.class));
        if (!jamaisInitialisee) {
            return;
        }
        for (String table : TABLES) {
            Integer lignes = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class);
            if (lignes != null && lignes > 0) {
                throw new IllegalStateException("DEMO_MODE refusé : la base contient déjà des données ("
                        + table + "), que la démo effacerait. Utiliser une base vide.");
            }
        }
    }

    private void insert(LocalDateTime now) {
        LocalDate today = now.toLocalDate();

        Map<Role, User> users = new EnumMap<>(Role.class);
        for (DemoData.Account account : data.accounts()) {
            users.put(account.role(), persist(new User(null, account.username(), account.username() + "@example.com",
                    passwordEncoder.encode(data.password()), account.role())));
        }

        ProductBacklog project = new ProductBacklog();
        project.setName(data.project());
        persist(project);

        Map<String, Epic> epics = new HashMap<>();
        for (DemoData.EpicData e : data.epics()) {
            Epic epic = new Epic();
            epic.setTitle(e.title());
            epic.setDescription(e.description());
            epic.setProductBacklog(project);
            epics.put(e.key(), persist(epic));
        }

        Map<String, SprintBacklog> sprintBacklogs = new HashMap<>();
        for (DemoData.SprintData s : data.sprints()) {
            Sprint sprint = new Sprint();
            sprint.setName(s.name());
            sprint.setStartDate(today.plusDays(s.startDay()));
            sprint.setEndDate(today.plusDays(s.endDay()));
            persist(sprint);
            SprintBacklog backlog = new SprintBacklog();
            backlog.setName("Backlog " + s.name());
            backlog.setSprint(sprint);
            sprintBacklogs.put(s.key(), persist(backlog));
        }

        // Toutes les stories existent avant le premier sprint
        LocalDateTime creation = today.plusDays(data.sprints().get(0).startDay() - 3L).atTime(9, 0);
        String po = users.get(Role.PO).getUsername();
        String sm = users.get(Role.SCRUM_MASTER).getUsername();
        int priority = 1;
        for (DemoData.StoryData s : data.stories()) {
            UserStory story = new UserStory();
            story.setTitle(s.title());
            story.setDescription("En tant qu'utilisateur, je veux "
                    + Character.toLowerCase(s.title().charAt(0)) + s.title().substring(1) + ".");
            story.setAcceptanceCriteria(s.criteria());
            story.setStoryPoints(s.points());
            story.setMoscowPriority(s.moscow());
            story.setPriority(priority++);
            story.setStatus(s.status());
            story.setProductBacklog(project);
            story.setEpic(epics.get(s.epic()));
            SprintBacklog sprintBacklog = sprintBacklogs.get(s.sprint());
            if (sprintBacklog != null) {
                story.setSprintBacklog(sprintBacklog);
                story.setSprint(sprintBacklog.getSprint());
            }
            persist(story);

            historique(story, null, UserStoryStatus.TODO, creation, po);
            if (s.startedDay() != null) {
                historique(story, UserStoryStatus.TODO, UserStoryStatus.IN_PROGRESS,
                        auPlusTard(today.plusDays(s.startedDay()).atTime(10, 0), now), sm);
            }
            if (s.doneDay() != null) {
                historique(story, UserStoryStatus.IN_PROGRESS, UserStoryStatus.DONE,
                        auPlusTard(today.plusDays(s.doneDay()).atTime(16, 30), now), sm);
            }

            for (DemoData.TaskData t : s.tasks()) {
                Task task = new Task();
                task.setTitle(t.title());
                task.setStatus(t.status());
                task.setUserStory(story);
                task.setSprintBacklog(sprintBacklog);
                task.setDeveloper(t.assigned() ? users.get(Role.DEV) : null);
                persist(task);
            }
        }
    }

    private void historique(UserStory story, UserStoryStatus avant, UserStoryStatus apres, LocalDateTime date,
                            String auteur) {
        persist(new StatusHistory(story.getId(), avant, apres, date, auteur));
    }

    /** Un evenement du jour prevu a 10 h ne doit pas etre dans le futur quand il est 3 h. */
    private static LocalDateTime auPlusTard(LocalDateTime date, LocalDateTime limite) {
        return date.isAfter(limite) ? limite : date;
    }

    private <T> T persist(T entity) {
        entityManager.persist(entity);
        return entity;
    }
}
