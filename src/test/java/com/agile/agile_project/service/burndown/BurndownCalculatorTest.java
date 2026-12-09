package com.agile.agile_project.service.burndown;

import com.agile.agile_project.dto.BurndownDTO;
import com.agile.agile_project.dto.BurndownDayDTO;
import com.agile.agile_project.exception.BusinessRuleException;
import com.agile.agile_project.model.StatusHistory;
import com.agile.agile_project.model.enums.UserStoryStatus;
import com.agile.agile_project.service.burndown.BurndownCalculator.StoryInput;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import static com.agile.agile_project.model.enums.UserStoryStatus.DONE;
import static com.agile.agile_project.model.enums.UserStoryStatus.IN_PROGRESS;
import static com.agile.agile_project.model.enums.UserStoryStatus.TODO;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Scenario de reference, calcule a la main.
 * Sprint du lundi 2026-03-02 au vendredi 2026-03-06 (5 jours), aujourd'hui = 2026-03-05.
 *
 *   A (5 pts)  TODO->IN_PROGRESS le 02/03 10h, IN_PROGRESS->DONE le 03/03 16h
 *   B (3 pts)  TODO->DONE le 05/03 9h
 *   C (vide=1) TODO->DONE le 04/03 11h, DONE->IN_PROGRESS le 05/03 14h (reouverte)
 *   D (2 pts)  aucun historique, TODO
 *   E (8 pts)  aucun historique mais DONE -> date de fin inconnue, exclue
 *
 *   Total = 5 + 3 + 1 + 2 = 11
 *   Restant fin 02/03 : A en cours, B, C, D a faire         = 5+3+1+2 = 11
 *   Restant fin 03/03 : A terminee                          = 3+1+2   = 6
 *   Restant fin 04/03 : C terminee                          = 3+2     = 5
 *   Restant fin 05/03 : B terminee, C rouverte              = 1+2     = 3
 *   06/03 : jour futur                                      = vide
 *   Ideal k = 11 * (4 - k) / 4 : 11 ; 8.25 ; 5.5 ; 2.75 ; 0
 */
class BurndownCalculatorTest {

    private static final LocalDate START = LocalDate.of(2026, 3, 2);
    private static final LocalDate END = LocalDate.of(2026, 3, 6);
    private static final LocalDate TODAY = LocalDate.of(2026, 3, 5);

    private static StatusHistory change(long storyId, UserStoryStatus from, UserStoryStatus to,
                                        int day, int hour) {
        return new StatusHistory(storyId, from, to, LocalDateTime.of(2026, 3, day, hour, 0), "sm");
    }

    private static final Map<Long, List<StatusHistory>> HISTORY = Map.of(
            1L, List.of(change(1, TODO, IN_PROGRESS, 2, 10), change(1, IN_PROGRESS, DONE, 3, 16)),
            2L, List.of(change(2, TODO, DONE, 5, 9)),
            3L, List.of(change(3, TODO, DONE, 4, 11), change(3, DONE, IN_PROGRESS, 5, 14)));

    private static List<Integer> remaining(BurndownDTO result) {
        return result.days().stream().map(BurndownDayDTO::remaining).toList();
    }

    private static List<Double> ideal(BurndownDTO result) {
        return result.days().stream().map(BurndownDayDTO::ideal).toList();
    }

    @Test
    void scenarioDeReferenceEnStoryPoints() {
        List<StoryInput> stories = List.of(
                new StoryInput(1L, DONE, 5),
                new StoryInput(2L, DONE, 3),
                new StoryInput(3L, IN_PROGRESS, null),
                new StoryInput(4L, TODO, 2),
                new StoryInput(5L, DONE, 8));

        BurndownDTO result = BurndownCalculator.compute(7L, START, END, TODAY, stories, HISTORY);

        assertThat(result.sprintId()).isEqualTo(7L);
        assertThat(result.unit()).isEqualTo("STORY_POINTS");
        assertThat(result.total()).isEqualTo(11);
        assertThat(result.excludedStoryIds()).containsExactly(5L);
        assertThat(result.days()).extracting(BurndownDayDTO::date).containsExactly(
                LocalDate.of(2026, 3, 2), LocalDate.of(2026, 3, 3), LocalDate.of(2026, 3, 4),
                LocalDate.of(2026, 3, 5), LocalDate.of(2026, 3, 6));
        assertThat(remaining(result)).containsExactly(11, 6, 5, 3, null);
        assertThat(ideal(result)).containsExactly(11.0, 8.25, 5.5, 2.75, 0.0);
    }

    /**
     * Memes stories sans estimation : chacune compte pour 1.
     * Total 4 ; restant 02/03 = 4, 03/03 = 3 (A), 04/03 = 2 (C), 05/03 = 2 (B terminee, C rouverte).
     * Ideal = 4 * (4 - k) / 4 : 4 ; 3 ; 2 ; 1 ; 0.
     */
    @Test
    void sansEstimationOnCompteLesStories() {
        List<StoryInput> stories = List.of(
                new StoryInput(1L, DONE, null),
                new StoryInput(2L, DONE, null),
                new StoryInput(3L, IN_PROGRESS, null),
                new StoryInput(4L, TODO, null),
                new StoryInput(5L, DONE, null));

        BurndownDTO result = BurndownCalculator.compute(7L, START, END, TODAY, stories, HISTORY);

        assertThat(result.unit()).isEqualTo("STORIES");
        assertThat(result.total()).isEqualTo(4);
        assertThat(result.excludedStoryIds()).containsExactly(5L);
        assertThat(remaining(result)).containsExactly(4, 3, 2, 2, null);
        assertThat(ideal(result)).containsExactly(4.0, 3.0, 2.0, 1.0, 0.0);
    }

    /** Story terminee avant le debut du sprint : deja hors du restant le premier jour. */
    @Test
    void uneStoryTermineeAvantLeSprintNestPlusRestante() {
        List<StoryInput> stories = List.of(
                new StoryInput(1L, DONE, 2),
                new StoryInput(2L, TODO, null));
        Map<Long, List<StatusHistory>> history = Map.of(
                1L, List.of(new StatusHistory(1L, TODO, DONE, LocalDateTime.of(2026, 2, 27, 17, 0), "sm")));

        BurndownDTO result = BurndownCalculator.compute(7L, START, END, TODAY, stories, history);

        // total = 2 + 1 = 3 ; restant = 1 (seule la story 2) jusqu'a aujourd'hui
        assertThat(result.total()).isEqualTo(3);
        assertThat(remaining(result)).containsExactly(1, 1, 1, 1, null);
    }

    /** Story creee directement DONE le 04/03 (ancien statut vide) : restante avant, terminee ensuite. */
    @Test
    void uneStoryCreeeTermineeEstDateeParSaCreation() {
        List<StoryInput> stories = List.of(new StoryInput(1L, DONE, null));
        Map<Long, List<StatusHistory>> history = Map.of(
                1L, List.of(new StatusHistory(1L, null, DONE, LocalDateTime.of(2026, 3, 4, 8, 0), "po")));

        BurndownDTO result = BurndownCalculator.compute(7L, START, END, TODAY, stories, history);

        assertThat(result.excludedStoryIds()).isEmpty();
        assertThat(remaining(result)).containsExactly(1, 1, 0, 0, null);
    }

    @Test
    void unSprintFuturNaPasDeRestantReel() {
        List<StoryInput> stories = List.of(new StoryInput(1L, TODO, 3));

        BurndownDTO result = BurndownCalculator.compute(7L, START, END, LocalDate.of(2026, 3, 1),
                stories, Map.of());

        assertThat(remaining(result)).containsOnlyNulls().hasSize(5);
        assertThat(ideal(result)).containsExactly(3.0, 2.25, 1.5, 0.75, 0.0);
    }

    @Test
    void unSprintSansStoryEstAZero() {
        BurndownDTO result = BurndownCalculator.compute(7L, START, END, TODAY, List.of(), Map.of());

        assertThat(result.unit()).isEqualTo("STORIES");
        assertThat(result.total()).isZero();
        assertThat(remaining(result)).containsExactly(0, 0, 0, 0, null);
        assertThat(ideal(result)).containsExactly(0.0, 0.0, 0.0, 0.0, 0.0);
    }

    @Test
    void unSprintDUnJourAUneLigneIdealeAZero() {
        BurndownDTO result = BurndownCalculator.compute(7L, TODAY, TODAY, TODAY,
                List.of(new StoryInput(1L, TODO, 2)), Map.of());

        assertThat(result.days()).hasSize(1);
        assertThat(remaining(result)).containsExactly(2);
        assertThat(ideal(result)).containsExactly(0.0);
    }

    @Test
    void desDatesManquantesOuInverseesSontRefusees() {
        assertThatThrownBy(() -> BurndownCalculator.compute(7L, null, END, TODAY, List.of(), Map.of()))
                .isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> BurndownCalculator.compute(7L, START, null, TODAY, List.of(), Map.of()))
                .isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> BurndownCalculator.compute(7L, END, START, TODAY, List.of(), Map.of()))
                .isInstanceOf(BusinessRuleException.class)
                .hasMessageContaining("antérieure");
    }

    @Test
    void laLigneIdealeEstArrondieADeuxDecimales() {
        // 10 * 2 / 3 = 6.666... -> 6.67 ; 10 * 1 / 3 = 3.333... -> 3.33
        assertThat(Arrays.asList(
                BurndownCalculator.ideal(10, 0, 4),
                BurndownCalculator.ideal(10, 1, 4),
                BurndownCalculator.ideal(10, 2, 4),
                BurndownCalculator.ideal(10, 3, 4)))
                .containsExactly(10.0, 6.67, 3.33, 0.0);
    }
}
