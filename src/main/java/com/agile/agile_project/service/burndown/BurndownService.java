package com.agile.agile_project.service.burndown;

import com.agile.agile_project.dto.BurndownDTO;
import com.agile.agile_project.exception.SprintNotFoundException;
import com.agile.agile_project.model.Sprint;
import com.agile.agile_project.model.StatusHistory;
import com.agile.agile_project.model.UserStory;
import com.agile.agile_project.repository.SprintRepository;
import com.agile.agile_project.repository.StatusHistoryRepository;
import com.agile.agile_project.repository.UserStoryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Charge le sprint, ses stories et leur historique, puis delegue le calcul a BurndownCalculator. */
@Service
@Transactional(readOnly = true)
public class BurndownService {

    private final SprintRepository sprintRepository;
    private final UserStoryRepository userStoryRepository;
    private final StatusHistoryRepository statusHistoryRepository;
    private final Clock clock;

    public BurndownService(SprintRepository sprintRepository,
                           UserStoryRepository userStoryRepository,
                           StatusHistoryRepository statusHistoryRepository,
                           Clock clock) {
        this.sprintRepository = sprintRepository;
        this.userStoryRepository = userStoryRepository;
        this.statusHistoryRepository = statusHistoryRepository;
        this.clock = clock;
    }

    public BurndownDTO burndown(Long sprintId) {
        Sprint sprint = sprintRepository.findById(sprintId)
                .orElseThrow(() -> new SprintNotFoundException(sprintId));

        List<UserStory> stories = userStoryRepository.findBySprintId(sprintId);
        List<Long> ids = stories.stream().map(UserStory::getId).toList();

        Map<Long, List<StatusHistory>> history = ids.isEmpty()
                ? Map.of()
                : statusHistoryRepository.findByUserStoryIdInOrderByChangedAtAscIdAsc(ids).stream()
                        .collect(Collectors.groupingBy(StatusHistory::getUserStoryId));

        List<BurndownCalculator.StoryInput> inputs = stories.stream()
                .map(s -> new BurndownCalculator.StoryInput(s.getId(), s.getStatus(), s.getStoryPoints()))
                .toList();

        return BurndownCalculator.compute(sprint.getId(), sprint.getStartDate(), sprint.getEndDate(),
                LocalDate.now(clock), inputs, history);
    }
}
