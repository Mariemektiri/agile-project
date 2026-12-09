package com.agile.agile_project.generation;

import java.util.List;

/** Format de sortie JSON impose au LLM (structured output). */
public record GeneratedUserStories(List<GeneratedUserStory> stories) {
}
