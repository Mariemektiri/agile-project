package com.agile.agile_project.model;

import com.agile.agile_project.model.enums.UserStoryStatus;
import jakarta.persistence.*;

import java.time.LocalDateTime;

/**
 * Un changement de statut d'une user story : ancien statut, nouveau statut,
 * date et utilisateur. L'ancien statut est vide pour une story creee avec un statut.
 */
@Entity
@Table(name = "status_history")
public class StatusHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_story_id", nullable = false)
    private Long userStoryId;

    @Enumerated(EnumType.STRING)
    @Column(name = "old_status")
    private UserStoryStatus oldStatus;

    @Enumerated(EnumType.STRING)
    @Column(name = "new_status", nullable = false)
    private UserStoryStatus newStatus;

    @Column(name = "changed_at", nullable = false)
    private LocalDateTime changedAt;

    @Column(name = "changed_by")
    private String changedBy;

    public StatusHistory() {}

    public StatusHistory(Long userStoryId, UserStoryStatus oldStatus, UserStoryStatus newStatus,
                         LocalDateTime changedAt, String changedBy) {
        this.userStoryId = userStoryId;
        this.oldStatus = oldStatus;
        this.newStatus = newStatus;
        this.changedAt = changedAt;
        this.changedBy = changedBy;
    }

    public Long getId() { return id; }

    public Long getUserStoryId() { return userStoryId; }

    public UserStoryStatus getOldStatus() { return oldStatus; }

    public UserStoryStatus getNewStatus() { return newStatus; }

    public LocalDateTime getChangedAt() { return changedAt; }

    public String getChangedBy() { return changedBy; }
}
