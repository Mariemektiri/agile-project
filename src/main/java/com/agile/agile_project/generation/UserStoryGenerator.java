package com.agile.agile_project.generation;

import java.util.List;

/** Fournisseur de suggestions de user stories (LLM ou client simule dans les tests). */
public interface UserStoryGenerator {

    /** Nom du generateur, renvoye au client (ex. le modele utilise). */
    String name();

    /** Indique si le generateur est configure (cle d'API presente). */
    boolean isConfigured();

    /**
     * Propose des user stories a partir d'une description libre.
     *
     * @throws GenerationUnavailableException si le service ne peut pas repondre
     */
    List<GeneratedUserStory> generate(String description);
}
