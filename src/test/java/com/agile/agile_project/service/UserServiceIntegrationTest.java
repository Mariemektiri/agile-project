package com.agile.agile_project.service;

import com.agile.agile_project.AbstractMySqlIntegrationTest;
import com.agile.agile_project.exception.UserNotFoundException;
import com.agile.agile_project.model.User;
import com.agile.agile_project.model.enums.Role;
import com.agile.agile_project.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class UserServiceIntegrationTest extends AbstractMySqlIntegrationTest {

    @Autowired private UserService service;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    @Test
    void chiffreLeMotDePasseAvantEnregistrement() {
        User saved = service.save(new User(null, "alice", "alice@example.com", "secret123", Role.DEV));

        String enBase = userRepository.findByUsername("alice").orElseThrow().getPassword();
        assertThat(enBase).isNotEqualTo("secret123");
        assertThat(passwordEncoder.matches("secret123", enBase)).isTrue();
        assertThat(service.getById(saved.getId()).getUsername()).isEqualTo("alice");
    }

    @Test
    void signaleUnUtilisateurInexistant() {
        assertThatThrownBy(() -> service.getById(999L)).isInstanceOf(UserNotFoundException.class);
        assertThatThrownBy(() -> service.delete(999L)).isInstanceOf(UserNotFoundException.class);
    }
}
