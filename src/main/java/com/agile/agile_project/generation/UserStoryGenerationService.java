package com.agile.agile_project.generation;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Orchestration de la generation : validation de l'entree, limite quotidienne, appel du LLM et, seulement si
 * {@code story-generation.fallback-enabled=true}, repli sur le generateur a base de regles.
 */
@Service
public class UserStoryGenerationService {

    private static final Logger log = LoggerFactory.getLogger(UserStoryGenerationService.class);

    private final UserStoryGenerator llm;
    private final GenerationQuota quota;
    private final UserStoryGenerator fallback = new RuleBasedUserStoryGenerator();
    private final boolean fallbackEnabled;
    private final int maxDescriptionLength;

    public UserStoryGenerationService(
            UserStoryGenerator llm,
            GenerationQuota quota,
            @Value("${story-generation.fallback-enabled:false}") boolean fallbackEnabled,
            @Value("${story-generation.max-description-length:4000}") int maxDescriptionLength) {
        this.llm = llm;
        this.quota = quota;
        this.fallbackEnabled = fallbackEnabled;
        this.maxDescriptionLength = maxDescriptionLength;
    }

    public UserStorySuggestions suggest(String description, String username) {
        if (description == null || description.isBlank()) {
            throw new IllegalArgumentException("La description est obligatoire");
        }
        if (description.length() > maxDescriptionLength) {
            throw new IllegalArgumentException(
                    "La description depasse " + maxDescriptionLength + " caracteres");
        }

        try {
            if (llm.isConfigured()) {
                quota.reserver(username);
            }
            List<GeneratedUserStory> stories = llm.generate(description.strip());
            return new UserStorySuggestions(UserStorySuggestions.Source.LLM, llm.name(), true,
                    UserStorySuggestions.NOTICE, stories);
        } catch (GenerationUnavailableException e) {
            if (!fallbackEnabled) {
                throw e;
            }
            log.warn("Generation par LLM indisponible, utilisation du mode de secours : {}", e.getMessage());
            // La limite atteinte est dite a l'utilisateur ; une panne reste dans les journaux
            String notice = e instanceof GenerationQuotaExceededException
                    ? e.getMessage() + " : mode sans IA utilisé. " + UserStorySuggestions.NOTICE : UserStorySuggestions.NOTICE;
            return new UserStorySuggestions(UserStorySuggestions.Source.FALLBACK, fallback.name(), true,
                    notice, fallback.generate(description.strip()));
        }
    }
}
