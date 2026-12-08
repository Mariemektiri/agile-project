package com.agile.agile_project.strategy;

import com.agile.agile_project.model.UserStory;
import com.agile.agile_project.model.enums.MoscowPriority;
import com.agile.agile_project.strategy.moscow.CouldPriorityStrategy;
import com.agile.agile_project.strategy.moscow.MoscowPriorityStrategy;
import com.agile.agile_project.strategy.moscow.MustPriorityStrategy;
import com.agile.agile_project.strategy.moscow.ShouldPriorityStrategy;
import com.agile.agile_project.strategy.moscow.WontPriorityStrategy;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class MoscowStrategiesTest {

    private void check(MoscowPriorityStrategy strategy, MoscowPriority expected, int expectedPriority) {
        UserStory us = new UserStory();

        strategy.apply(us);

        assertEquals(expected, us.getMoscowPriority());
        assertEquals(expectedPriority, us.getPriority());
    }

    @Test
    void mustHasHighestPriority() {
        check(new MustPriorityStrategy(), MoscowPriority.MUST, 1);
    }

    @Test
    void shouldHasPriorityTwo() {
        check(new ShouldPriorityStrategy(), MoscowPriority.SHOULD, 2);
    }

    @Test
    void couldHasPriorityThree() {
        check(new CouldPriorityStrategy(), MoscowPriority.COULD, 3);
    }

    @Test
    void wontHasLowestPriority() {
        check(new WontPriorityStrategy(), MoscowPriority.WONT, 4);
    }
}
