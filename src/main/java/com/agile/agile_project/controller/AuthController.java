package com.agile.agile_project.controller;

import com.agile.agile_project.dto.LoginRequest;
import com.agile.agile_project.dto.RegisterRequest;
import com.agile.agile_project.exception.InvalidCredentialsException;
import com.agile.agile_project.model.User;
import com.agile.agile_project.repository.UserRepository;
import com.agile.agile_project.security.JwtUtil;
import com.agile.agile_project.service.UserService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final JwtUtil jwtUtil;
    private final UserService userService;
    private final PasswordEncoder encoder;

    public AuthController(UserRepository userRepository, JwtUtil jwtUtil,
                          UserService userService, PasswordEncoder encoder) {
        this.userRepository = userRepository;
        this.jwtUtil = jwtUtil;
        this.userService = userService;
        this.encoder = encoder;
    }

    @PostMapping("/register")
    public String register(@RequestBody RegisterRequest request) {
        userService.save(request.toUser()); // chiffre le mot de passe, 409 si le nom est deja pris
        return "User registered";
    }

    @PostMapping("/login")
    public String login(@RequestBody LoginRequest loginRequest) {

        // Meme reponse pour un utilisateur inconnu ou un mauvais mot de passe
        User user = userRepository.findByUsername(loginRequest.getUsername())
                .orElseThrow(InvalidCredentialsException::new);

        if (!encoder.matches(loginRequest.getPassword(), user.getPassword())) {
            throw new InvalidCredentialsException();
        }

        return jwtUtil.generateToken(user);
    }

}
