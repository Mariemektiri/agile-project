package com.agile.agile_project.service;

import com.agile.agile_project.AbstractMySqlIntegrationTest;
import com.agile.agile_project.exception.BusinessRuleException;
import com.agile.agile_project.exception.SprintNotFoundException;
import com.agile.agile_project.exception.UserStoryNotFoundException;
import com.agile.agile_project.model.Sprint;
import com.agile.agile_project.model.SprintBacklog;
import com.agile.agile_project.model.Task;
import com.agile.agile_project.model.UserStory;
import com.agile.agile_project.model.enums.MoscowPriority;
import com.agile.agile_project.model.enums.TaskStatus;
import com.agile.agile_project.model.enums.UserStoryStatus;
import com.agile.agile_project.repository.SprintBacklogRepository;
import com.agile.agile_project.repository.SprintRepository;
import com.agile.agile_project.repository.TaskRepository;
import com.agile.agile_project.repository.UserStoryRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class UserStoryServiceIntegrationTest extends AbstractMySqlIntegrationTest {

    @Autowired private UserStoryService service;
    @Autowired private UserStoryRepository userStoryRepository;
    @Autowired private TaskRepository taskRepository;
    @Autowired private SprintRepository sprintRepository;
    @Autowired private SprintBacklogRepository sprintBacklogRepository;

    private UserStory nouvelleStory(String titre) {
        UserStory us = new UserStory();
        us.setTitle(titre);
        us.setStatus(UserStoryStatus.TODO);
        return service.save(us);
    }

    @Test
    void enregistreEtRelitUneStoryEnBase() {
        UserStory saved = nouvelleStory("Connexion");

        UserStory relue = service.getById(saved.getId());

        assertThat(relue.getTitle()).isEqualTo("Connexion");
        assertThat(relue.getStatus()).isEqualTo(UserStoryStatus.TODO);
    }

    @Test
    void refuseDonePourUneStorySansTacheEtNeModifiePasLaBase() {
        UserStory us = nouvelleStory("Sans tache");

        assertThatThrownBy(() -> service.changeStatus(us.getId(), UserStoryStatus.DONE))
                .isInstanceOf(BusinessRuleException.class);

        assertThat(userStoryRepository.findById(us.getId()).orElseThrow().getStatus())
                .isEqualTo(UserStoryStatus.TODO);
    }

    @Test
    void passeADonePourUneStoryAvecTache() {
        UserStory us = nouvelleStory("Avec tache");
        Task task = new Task();
        task.setTitle("Ecrire le code");
        task.setStatus(TaskStatus.TODO);
        task.setUserStory(us);
        taskRepository.save(task);

        service.changeStatus(us.getId(), UserStoryStatus.DONE);

        assertThat(userStoryRepository.findById(us.getId()).orElseThrow().getStatus())
                .isEqualTo(UserStoryStatus.DONE);
    }

    @Test
    void appliqueLaPrioriteMoscowEtLaPersiste() {
        UserStory us = nouvelleStory("Moscow");

        service.changeMoscowPriority(us.getId(), MoscowPriority.SHOULD);

        UserStory relue = userStoryRepository.findById(us.getId()).orElseThrow();
        assertThat(relue.getMoscowPriority()).isEqualTo(MoscowPriority.SHOULD);
        assertThat(relue.getPriority()).isEqualTo(2);
    }

    @Test
    void affecteUneStoryAUnSprintEtASonBacklog() {
        UserStory us = nouvelleStory("Sprint");
        Sprint sprint = new Sprint();
        sprint.setName("Sprint 1");
        sprint = sprintRepository.save(sprint);
        SprintBacklog backlog = new SprintBacklog();
        backlog.setName("Backlog sprint 1");
        backlog.setSprint(sprint);
        backlog = sprintBacklogRepository.save(backlog);

        service.assignToSprint(us.getId(), sprint.getId(), backlog.getId());

        UserStory relue = userStoryRepository.findById(us.getId()).orElseThrow();
        assertThat(relue.getSprint().getId()).isEqualTo(sprint.getId());
        assertThat(relue.getSprintBacklog().getId()).isEqualTo(backlog.getId());
    }

    @Test
    void refuseLAffectationAUnSprintInexistant() {
        UserStory us = nouvelleStory("Sprint inconnu");

        assertThatThrownBy(() -> service.assignToSprint(us.getId(), 999L, 999L))
                .isInstanceOf(SprintNotFoundException.class);
    }

    @Test
    void supprimeUneStoryEtSignaleUneStoryInexistante() {
        UserStory us = nouvelleStory("A supprimer");

        service.delete(us.getId());

        assertThat(userStoryRepository.existsById(us.getId())).isFalse();
        assertThatThrownBy(() -> service.delete(us.getId()))
                .isInstanceOf(UserStoryNotFoundException.class);
    }
}
