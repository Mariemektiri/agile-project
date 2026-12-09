package com.agile.agile_project.event;

import com.agile.agile_project.model.enums.UserStoryStatus;

import java.time.LocalDateTime;

/**
 * Publie a chaque changement de statut d'une user story (et a sa creation avec un statut,
 * oldStatus etant alors vide). changedBy est le nom de l'utilisateur authentifie, s'il y en a un.
 */
public class UserStoryStatusChangedEvent {

    private final Long userStoryId;
    private final UserStoryStatus oldStatus;
    private final UserStoryStatus newStatus;
    private final LocalDateTime changedAt;
    private final String changedBy;

    public UserStoryStatusChangedEvent(Long userStoryId, UserStoryStatus oldStatus,
                                       UserStoryStatus newStatus, LocalDateTime changedAt,
                                       String changedBy) {
        this.userStoryId = userStoryId;
        this.oldStatus = oldStatus;
        this.newStatus = newStatus;
        this.changedAt = changedAt;
        this.changedBy = changedBy;
    }

    public Long getUserStoryId() {
        return userStoryId;
    }

    public UserStoryStatus getOldStatus() {
        return oldStatus;
    }

    public UserStoryStatus getNewStatus() {
        return newStatus;
    }

    public LocalDateTime getChangedAt() {
        return changedAt;
    }

    public String getChangedBy() {
        return changedBy;
    }
}
