package com.agile.agile_project.controller;

import com.agile.agile_project.generation.UserStoryGenerationService;
import com.agile.agile_project.generation.UserStorySuggestions;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/user-stories")
public class UserStoryGenerationController {

    private final UserStoryGenerationService service;

    public UserStoryGenerationController(UserStoryGenerationService service) {
        this.service = service;
    }

    /** Propose des user stories a partir d'une description libre. Rien n'est enregistre. */
    @PreAuthorize("hasRole('PO')")
    @PostMapping("/generate")
    public UserStorySuggestions generate(@RequestBody GenerationRequest request, Authentication authentication) {
        return service.suggest(request.description(), authentication.getName());
    }

    public record GenerationRequest(String description) {
    }
}
