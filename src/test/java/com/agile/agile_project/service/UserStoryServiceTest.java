package com.agile.agile_project.service;

import com.agile.agile_project.event.UserStoryStatusChangedEvent;
import com.agile.agile_project.exception.BusinessRuleException;
import com.agile.agile_project.exception.UserStoryNotFoundException;
import com.agile.agile_project.model.Task;
import com.agile.agile_project.model.UserStory;
import com.agile.agile_project.model.enums.MoscowPriority;
import com.agile.agile_project.model.enums.UserStoryStatus;
import com.agile.agile_project.repository.SprintBacklogRepository;
import com.agile.agile_project.repository.SprintRepository;
import com.agile.agile_project.repository.UserStoryRepository;
import com.agile.agile_project.service.Impl.UserStoryServiceImpl;
import com.agile.agile_project.strategy.moscow.MoscowPriorityStrategy;
import com.agile.agile_project.strategy.moscow.MustPriorityStrategy;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.context.ApplicationEventPublisher;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;

class UserStoryServiceTest {

    private UserStoryRepository repository;
    private ApplicationEventPublisher eventPublisher;
    private UserStoryServiceImpl service;

    @BeforeEach
    void setUp() {
        repository = Mockito.mock(UserStoryRepository.class);
        eventPublisher = Mockito.mock(ApplicationEventPublisher.class);

        Map<String, MoscowPriorityStrategy> strategies =
                Map.of("MUST", new MustPriorityStrategy());

        service = new UserStoryServiceImpl(
                repository,
                Mockito.mock(SprintRepository.class),
                Mockito.mock(SprintBacklogRepository.class),
                strategies,
                eventPublisher,
                java.time.Clock.systemUTC());

        Mockito.when(repository.save(any(UserStory.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    private UserStory userStory(List<Task> tasks) {
        UserStory us = new UserStory();
        us.setId(1L);
        us.setStatus(UserStoryStatus.TODO);
        us.setTasks(tasks);
        return us;
    }

    @Test
    void shouldChangeStatusAndPublishEvent() {
        UserStory us = userStory(List.of(new Task()));
        Mockito.when(repository.findById(1L)).thenReturn(Optional.of(us));

        UserStory result = service.changeStatus(1L, UserStoryStatus.DONE);

        assertEquals(UserStoryStatus.DONE, result.getStatus());
        Mockito.verify(repository).save(us);

        ArgumentCaptor<Object> captor = ArgumentCaptor.forClass(Object.class);
        Mockito.verify(eventPublisher).publishEvent(captor.capture());
        UserStoryStatusChangedEvent event = (UserStoryStatusChangedEvent) captor.getValue();
        assertEquals(1L, event.getUserStoryId());
        assertEquals(UserStoryStatus.DONE, event.getNewStatus());
    }

    @Test
    void shouldRefuseDoneWithoutTasks() {
        UserStory us = userStory(List.of());
        Mockito.when(repository.findById(1L)).thenReturn(Optional.of(us));

        assertThrows(BusinessRuleException.class,
                () -> service.changeStatus(1L, UserStoryStatus.DONE));

        Mockito.verify(repository, Mockito.never()).save(any(UserStory.class));
        Mockito.verifyNoInteractions(eventPublisher);
    }

    @Test
    void shouldApplyMoscowStrategy() {
        UserStory us = userStory(List.of());
        Mockito.when(repository.findById(1L)).thenReturn(Optional.of(us));

        UserStory result = service.changeMoscowPriority(1L, MoscowPriority.MUST);

        assertEquals(MoscowPriority.MUST, result.getMoscowPriority());
        assertEquals(1, result.getPriority());
    }

    @Test
    void shouldRejectUnknownMoscowStrategy() {
        UserStory us = userStory(List.of());
        Mockito.when(repository.findById(1L)).thenReturn(Optional.of(us));

        assertThrows(BusinessRuleException.class,
                () -> service.changeMoscowPriority(1L, MoscowPriority.WONT));
    }

    @Test
    void shouldThrowWhenUserStoryNotFound() {
        Mockito.when(repository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(UserStoryNotFoundException.class, () -> service.getById(99L));
    }
}
