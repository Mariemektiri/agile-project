package com.agile.agile_project.demo;

import com.agile.agile_project.model.enums.MoscowPriority;
import com.agile.agile_project.model.enums.Role;
import com.agile.agile_project.model.enums.TaskStatus;
import com.agile.agile_project.model.enums.UserStoryStatus;

import java.util.List;

/** Contenu de demo/demo-data.json. Les jours sont des decalages par rapport au jour de la reinitialisation. */
record DemoData(String project, String password, List<Account> accounts, List<SprintData> sprints,
                List<EpicData> epics, List<StoryData> stories) {

    record Account(String username, Role role) {}

    record SprintData(String key, String name, int startDay, int endDay) {}

    record EpicData(String key, String title, String description) {}

    record StoryData(String title, String criteria, String epic, Integer points, MoscowPriority moscow,
                     String sprint, UserStoryStatus status, Integer startedDay, Integer doneDay,
                     List<TaskData> tasks) {}

    record TaskData(String title, TaskStatus status, boolean assigned) {}
}
