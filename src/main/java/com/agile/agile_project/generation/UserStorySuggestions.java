package com.agile.agile_project.generation;

import java.util.List;

/**
 * Reponse de l'endpoint de generation. Les stories ne sont PAS enregistrees :
 * le Product Owner les relit, les corrige puis les cree via POST /api/user-stories.
 *
 * @param source         LLM ou FALLBACK (mode de secours)
 * @param generator      modele ou generateur utilise
 * @param reviewRequired toujours vrai : les suggestions doivent etre relues
 * @param notice         rappel lisible de cette limite
 * @param stories        suggestions
 */
public record UserStorySuggestions(
        Source source,
        String generator,
        boolean reviewRequired,
        String notice,
        List<GeneratedUserStory> stories) {

    public enum Source { LLM, FALLBACK }

    static final String NOTICE = "Suggestions generees automatiquement, non enregistrees. "
            + "Elles peuvent etre incompletes ou inexactes : le Product Owner doit les relire "
            + "et les valider avant de les creer.";
}
