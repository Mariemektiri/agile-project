package com.agile.agile_project.service.burndown;

import com.agile.agile_project.dto.BurndownDTO;
import com.agile.agile_project.dto.BurndownDayDTO;
import com.agile.agile_project.exception.BusinessRuleException;
import com.agile.agile_project.model.StatusHistory;
import com.agile.agile_project.model.enums.UserStoryStatus;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Calcul pur du burndown (sans base ni horloge), teste avec des dates fixes.
 *
 * <ul>
 *   <li>Poids d'une story : ses story points, ou 1 s'ils sont vides.</li>
 *   <li>Unité : STORY_POINTS si au moins une story comptée est estimée, sinon STORIES.</li>
 *   <li>Statut d'une story en fin de jour J : nouveau statut du dernier changement daté de J ou avant ;
 *       sans changement jusque-là, ancien statut du premier changement ;
 *       sans historique du tout, statut actuel.</li>
 *   <li>Une story DONE sans historique n'a pas de date de fin connue : elle est exclue et signalée.</li>
 *   <li>Restant réel d'un jour : somme des poids des stories non DONE ; vide pour un jour après aujourd'hui.</li>
 *   <li>Ligne idéale : total le premier jour, 0 le dernier, linéaire entre les deux.</li>
 * </ul>
 */
public final class BurndownCalculator {

    public static final String UNIT_POINTS = "STORY_POINTS";
    public static final String UNIT_STORIES = "STORIES";

    /** Ce dont le calcul a besoin d'une story du sprint. */
    public record StoryInput(Long id, UserStoryStatus status, Integer storyPoints) {}

    private BurndownCalculator() {}

    public static BurndownDTO compute(Long sprintId, LocalDate start, LocalDate end, LocalDate today,
                                      List<StoryInput> stories,
                                      Map<Long, List<StatusHistory>> historyByStory) {
        if (start == null || end == null) {
            throw new BusinessRuleException("Le sprint doit avoir une date de début et une date de fin");
        }
        if (end.isBefore(start)) {
            throw new BusinessRuleException("La date de fin du sprint est antérieure à sa date de début");
        }

        List<StoryInput> counted = new ArrayList<>();
        List<Long> excluded = new ArrayList<>();
        for (StoryInput story : stories) {
            List<StatusHistory> history = historyByStory.getOrDefault(story.id(), List.of());
            if (history.isEmpty() && story.status() == UserStoryStatus.DONE) {
                excluded.add(story.id());
            } else {
                counted.add(story);
            }
        }

        boolean estimated = counted.stream().anyMatch(s -> s.storyPoints() != null);
        int total = counted.stream().mapToInt(BurndownCalculator::weight).sum();

        int dayCount = (int) ChronoUnit.DAYS.between(start, end) + 1;
        List<BurndownDayDTO> days = new ArrayList<>(dayCount);
        for (int k = 0; k < dayCount; k++) {
            LocalDate day = start.plusDays(k);
            Integer remaining = day.isAfter(today) ? null : remainingAt(day, counted, historyByStory);
            days.add(new BurndownDayDTO(day, remaining, ideal(total, k, dayCount)));
        }

        return new BurndownDTO(sprintId, start, end, estimated ? UNIT_POINTS : UNIT_STORIES,
                total, excluded, days);
    }

    static int weight(StoryInput story) {
        return story.storyPoints() != null ? story.storyPoints() : 1;
    }

    private static int remainingAt(LocalDate day, List<StoryInput> stories,
                                   Map<Long, List<StatusHistory>> historyByStory) {
        int remaining = 0;
        for (StoryInput story : stories) {
            UserStoryStatus status = statusAt(day, story, historyByStory.getOrDefault(story.id(), List.of()));
            if (status != UserStoryStatus.DONE) {
                remaining += weight(story);
            }
        }
        return remaining;
    }

    /** Statut en fin de journée ; l'historique est trié par date croissante. */
    static UserStoryStatus statusAt(LocalDate day, StoryInput story, List<StatusHistory> history) {
        if (history.isEmpty()) {
            return story.status();
        }
        UserStoryStatus status = history.get(0).getOldStatus();
        for (StatusHistory change : history) {
            if (change.getChangedAt().toLocalDate().isAfter(day)) {
                break;
            }
            status = change.getNewStatus();
        }
        return status;
    }

    static double ideal(int total, int dayIndex, int dayCount) {
        if (dayCount == 1) {
            return 0;
        }
        double value = total * (double) (dayCount - 1 - dayIndex) / (dayCount - 1);
        return Math.round(value * 100) / 100.0;
    }
}
