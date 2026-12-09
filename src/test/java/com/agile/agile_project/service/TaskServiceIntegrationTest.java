package com.agile.agile_project.service;

import com.agile.agile_project.AbstractMySqlIntegrationTest;
import com.agile.agile_project.exception.BusinessRuleException;
import com.agile.agile_project.exception.TaskNotFoundException;
import com.agile.agile_project.exception.UserNotFoundException;
import com.agile.agile_project.model.Task;
import com.agile.agile_project.model.User;
import com.agile.agile_project.model.enums.Role;
import com.agile.agile_project.model.enums.TaskStatus;
import com.agile.agile_project.repository.TaskRepository;
import com.agile.agile_project.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class TaskServiceIntegrationTest extends AbstractMySqlIntegrationTest {

    @Autowired private TaskService service;
    @Autowired private TaskRepository taskRepository;
    @Autowired private UserRepository userRepository;

    private Task nouvelleTache() {
        Task task = new Task();
        task.setTitle("Tache");
        task.setStatus(TaskStatus.TODO);
        return service.save(task);
    }

    private User utilisateur(String username, Role role) {
        return userRepository.save(new User(null, username, username + "@example.com", "x", role));
    }

    @Test
    void affecteUneTacheAUnDeveloppeur() {
        Task task = nouvelleTache();
        User dev = utilisateur("dev1", Role.DEV);

        service.assignToDeveloper(task.getId(), dev.getId());

        assertThat(taskRepository.findById(task.getId()).orElseThrow().getDeveloper().getId())
                .isEqualTo(dev.getId());
    }

    @Test
    void refuseDAffecterUneTacheAUnUtilisateurQuiNestPasDev() {
        Task task = nouvelleTache();
        User po = utilisateur("po1", Role.PO);

        assertThatThrownBy(() -> service.assignToDeveloper(task.getId(), po.getId()))
                .isInstanceOf(BusinessRuleException.class);

        assertThat(taskRepository.findById(task.getId()).orElseThrow().getDeveloper()).isNull();
    }

    @Test
    void signaleUnDeveloppeurOuUneTacheInexistants() {
        Task task = nouvelleTache();
        User dev = utilisateur("dev2", Role.DEV);

        assertThatThrownBy(() -> service.assignToDeveloper(task.getId(), 999L))
                .isInstanceOf(UserNotFoundException.class);
        assertThatThrownBy(() -> service.assignToDeveloper(999L, dev.getId()))
                .isInstanceOf(TaskNotFoundException.class);
    }

    @Test
    void changeLeStatutEtLePersiste() {
        Task task = nouvelleTache();

        service.changeStatus(task.getId(), TaskStatus.DONE);

        assertThat(taskRepository.findById(task.getId()).orElseThrow().getStatus())
                .isEqualTo(TaskStatus.DONE);
    }
}
