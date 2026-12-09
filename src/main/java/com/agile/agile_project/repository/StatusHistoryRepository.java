package com.agile.agile_project.repository;

import com.agile.agile_project.model.StatusHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface StatusHistoryRepository extends JpaRepository<StatusHistory, Long> {

    List<StatusHistory> findByUserStoryIdOrderByChangedAtAscIdAsc(Long userStoryId);

    List<StatusHistory> findByUserStoryIdInOrderByChangedAtAscIdAsc(Collection<Long> userStoryIds);
}
