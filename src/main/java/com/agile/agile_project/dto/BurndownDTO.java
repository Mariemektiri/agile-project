package com.agile.agile_project.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;
import java.util.List;

@Schema(description = "Burndown d'un sprint : travail restant réel et ligne idéale, jour par jour")
public record BurndownDTO(

        @Schema(example = "1")
        Long sprintId,

        @Schema(example = "2026-03-02")
        LocalDate startDate,

        @Schema(example = "2026-03-06")
        LocalDate endDate,

        @Schema(description = "STORY_POINTS si au moins une story du sprint est estimée "
                + "(une story sans estimation compte alors pour 1), sinon STORIES (nombre de stories)",
                allowableValues = {"STORY_POINTS", "STORIES"}, example = "STORY_POINTS")
        String unit,

        @Schema(description = "Travail total du sprint, dans l'unité ci-dessus (stories exclues non comptées)",
                example = "11")
        int total,

        @Schema(description = "Stories terminées (DONE) sans aucun historique de statut : leur date de fin "
                + "est inconnue, elles sont exclues du calcul")
        List<Long> excludedStoryIds,

        @Schema(description = "Un point par jour, du début à la fin du sprint inclus")
        List<BurndownDayDTO> days
) {
}
