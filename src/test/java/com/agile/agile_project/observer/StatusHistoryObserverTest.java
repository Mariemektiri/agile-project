package com.agile.agile_project.observer;

import com.agile.agile_project.event.UserStoryStatusChangedEvent;
import com.agile.agile_project.model.StatusHistory;
import com.agile.agile_project.repository.StatusHistoryRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;

import java.time.LocalDateTime;

import static com.agile.agile_project.model.enums.UserStoryStatus.DONE;
import static com.agile.agile_project.model.enums.UserStoryStatus.IN_PROGRESS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;

class StatusHistoryObserverTest {

    private final StatusHistoryRepository repository = Mockito.mock(StatusHistoryRepository.class);
    private final StatusHistoryObserver observer = new StatusHistoryObserver(repository);

    private static final LocalDateTime AT = LocalDateTime.of(2026, 3, 4, 11, 30);

    @Test
    void enregistreLeChangement() {
        observer.onStatusChanged(new UserStoryStatusChangedEvent(42L, IN_PROGRESS, DONE, AT, "sm"));

        ArgumentCaptor<StatusHistory> captor = ArgumentCaptor.forClass(StatusHistory.class);
        Mockito.verify(repository).save(captor.capture());
        StatusHistory saved = captor.getValue();
        assertThat(saved.getUserStoryId()).isEqualTo(42L);
        assertThat(saved.getOldStatus()).isEqualTo(IN_PROGRESS);
        assertThat(saved.getNewStatus()).isEqualTo(DONE);
        assertThat(saved.getChangedAt()).isEqualTo(AT);
        assertThat(saved.getChangedBy()).isEqualTo("sm");
    }

    @Test
    void ignoreUnStatutInchange() {
        observer.onStatusChanged(new UserStoryStatusChangedEvent(42L, DONE, DONE, AT, "sm"));

        Mockito.verify(repository, Mockito.never()).save(any());
    }
}
