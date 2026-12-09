package com.agile.agile_project.observer;

import com.agile.agile_project.event.UserStoryStatusChangedEvent;
import com.agile.agile_project.model.StatusHistory;
import com.agile.agile_project.repository.StatusHistoryRepository;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Observateur qui enregistre chaque changement de statut dans status_history.
 * Il s'execute dans la transaction du changement : si l'enregistrement echoue,
 * le changement de statut est annule lui aussi. Un statut inchange n'est pas enregistre.
 */
@Component
public class StatusHistoryObserver {

    private final StatusHistoryRepository repository;

    public StatusHistoryObserver(StatusHistoryRepository repository) {
        this.repository = repository;
    }

    @EventListener
    public void onStatusChanged(UserStoryStatusChangedEvent event) {
        if (event.getNewStatus() == null || event.getNewStatus() == event.getOldStatus()) {
            return;
        }
        repository.save(new StatusHistory(
                event.getUserStoryId(),
                event.getOldStatus(),
                event.getNewStatus(),
                event.getChangedAt(),
                event.getChangedBy()));
    }
}
