package com.agile.agile_project.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.LocalDate;

@Schema(description = "Un jour du burndown")
public record BurndownDayDTO(

        @Schema(example = "2026-03-03")
        LocalDate date,

        @Schema(description = "Travail restant réel en fin de journée ; vide pour un jour futur",
                example = "6", nullable = true)
        Integer remaining,

        @Schema(description = "Ligne idéale : décroissance linéaire du total (premier jour) à 0 (dernier jour), "
                + "arrondie à 2 décimales", example = "8.25")
        double ideal
) {
}
