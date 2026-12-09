package com.agile.agile_project.generation;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Orchestration de la generation : validation de l'entree, appel du LLM et, seulement si
 * {@code story-generation.fallback-enabled=true}, repli sur le generateur a base de regles.
 */
@Service
public class UserStoryGenerationService {

    private static final Logger log = LoggerFactory.getLogger(UserStoryGenerationService.class);

    private final UserStoryGenerator llm;
    private final UserStoryGenerator fallback = new RuleBasedUserStoryGenerator();
    private final boolean fallbackEnabled;
    private final int maxDescriptionLength;

    public UserStoryGenerationService(
            UserStoryGenerator llm,
            @Value("${story-generation.fallback-enabled:false}") boolean fallbackEnabled,
            @Value("${story-generation.max-description-length:4000}") int maxDescriptionLength) {
        this.llm = llm;
        this.fallbackEnabled = fallbackEnabled;
        this.maxDescriptionLength = maxDescriptionLength;
    }

    public UserStorySuggestions suggest(String description) {
        if (description == null || description.isBlank()) {
            throw new IllegalArgumentException("La description est obligatoire");
        }
        if (description.length() > maxDescriptionLength) {
            throw new IllegalArgumentException(
                    "La description depasse " + maxDescriptionLength + " caracteres");
        }

        try {
            List<GeneratedUserStory> stories = llm.generate(description.strip());
            return new UserStorySuggestions(UserStorySuggestions.Source.LLM, llm.name(), true,
                    UserStorySuggestions.NOTICE, stories);
        } catch (GenerationUnavailableException e) {
            if (!fallbackEnabled) {
                throw e;
            }
            log.warn("Generation par LLM indisponible, utilisation du mode de secours : {}", e.getMessage());
            return new UserStorySuggestions(UserStorySuggestions.Source.FALLBACK, fallback.name(), true,
                    UserStorySuggestions.NOTICE, fallback.generate(description.strip()));
        }
    }
}
