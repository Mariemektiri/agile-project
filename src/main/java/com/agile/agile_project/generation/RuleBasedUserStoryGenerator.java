package com.agile.agile_project.generation;

import java.util.Arrays;
import java.util.List;

/**
 * Mode de secours, sans LLM : decoupe la description en phrases et transforme chacune
 * en brouillon de user story. Volontairement simple et previsible ; il ne fait que reformuler
 * le texte fourni et laisse les criteres d'acceptation au Product Owner.
 */
public class RuleBasedUserStoryGenerator implements UserStoryGenerator {

    private static final int MIN_WORDS = 3;
    private static final int MAX_TITLE_LENGTH = 80;

    @Override
    public String name() {
        return "regles-simples";
    }

    @Override
    public boolean isConfigured() {
        return true;
    }

    @Override
    public List<GeneratedUserStory> generate(String description) {
        return Arrays.stream(description.split("[.!?;\\n]+"))
                .map(String::strip)
                .filter(phrase -> phrase.split("\\s+").length >= MIN_WORDS)
                .limit(AnthropicUserStoryGenerator.MAX_STORIES)
                .map(this::versStory)
                .toList();
    }

    private GeneratedUserStory versStory(String phrase) {
        String titre = phrase.length() <= MAX_TITLE_LENGTH ? phrase : phrase.substring(0, MAX_TITLE_LENGTH - 3) + "...";
        String besoin = Character.toLowerCase(phrase.charAt(0)) + phrase.substring(1);
        return new GeneratedUserStory(
                titre,
                "En tant qu'utilisateur, je veux " + besoin,
                "A definir par le Product Owner");
    }
}
