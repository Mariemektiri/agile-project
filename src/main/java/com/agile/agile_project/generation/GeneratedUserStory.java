package com.agile.agile_project.generation;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;

/** User story proposee (non enregistree) : a relire par le Product Owner. */
public record GeneratedUserStory(
        @JsonPropertyDescription("Titre court de la user story")
        String title,
        @JsonPropertyDescription("Formulation : En tant que <role>, je veux <besoin> afin de <benefice>")
        String description,
        @JsonPropertyDescription("Criteres d'acceptation verifiables, separes par des retours a la ligne")
        String acceptanceCriteria) {
}
