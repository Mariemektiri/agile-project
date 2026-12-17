package com.agile.agile_project.service.Impl;

import com.agile.agile_project.exception.UserNotFoundException;
import com.agile.agile_project.exception.UsernameAlreadyTakenException;
import com.agile.agile_project.model.User;
import com.agile.agile_project.repository.UserRepository;
import com.agile.agile_project.service.UserService;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class UserServiceImpl implements UserService {

    private static final String USERNAME_CONSTRAINT = "uk_user_username";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserServiceImpl(UserRepository userRepository,
                           PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public User save(User user) {
        if (userRepository.existsByUsername(user.getUsername())) {
            throw new UsernameAlreadyTakenException(user.getUsername());
        }
        user.setPassword(passwordEncoder.encode(user.getPassword()));
        try {
            // flush immediat : la contrainte unique est verifiee ici, pas a la fin de la transaction
            return userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException e) {
            // Deux inscriptions simultanees passent toutes deux le test ci-dessus : la base tranche
            if (String.valueOf(e.getMostSpecificCause().getMessage()).contains(USERNAME_CONSTRAINT)) {
                throw new UsernameAlreadyTakenException(user.getUsername());
            }
            throw e;
        }
    }

    @Override
    public User getById(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new UserNotFoundException(id));
    }

    @Override
    public List<User> getAll() {
        return userRepository.findAll();
    }

    @Override
    public void delete(Long id) {
        if (!userRepository.existsById(id)) {
            throw new UserNotFoundException(id);
        }
        userRepository.deleteById(id);
    }
}
