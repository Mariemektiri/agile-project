package com.agile.agile_project.generation;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;

class RuleBasedUserStoryGeneratorTest {

    private final RuleBasedUserStoryGenerator generator = new RuleBasedUserStoryGenerator();

    @Test
    void creeUneStoryParPhraseEtIgnoreLesFragmentsTropCourts() {
        List<GeneratedUserStory> stories = generator.generate(
                "Exporter le backlog en CSV. Ok ! Recevoir une alerte quand un sprint se termine\nMerci");

        assertThat(stories).extracting(GeneratedUserStory::title)
                .containsExactly("Exporter le backlog en CSV", "Recevoir une alerte quand un sprint se termine");
        assertThat(stories.get(0).description()).isEqualTo("En tant qu'utilisateur, je veux exporter le backlog en CSV");
        assertThat(stories.get(0).acceptanceCriteria()).isEqualTo("A definir par le Product Owner");
    }

    @Test
    void limiteLeNombreDeStoriesEtLaLongueurDuTitre() {
        String texte = IntStream.range(0, 15).mapToObj(i -> "phrase numero " + i + " assez longue")
                .collect(Collectors.joining(". "));
        assertThat(generator.generate(texte)).hasSize(AnthropicUserStoryGenerator.MAX_STORIES);

        String longue = "mot ".repeat(40).strip();
        assertThat(generator.generate(longue).get(0).title()).hasSize(80).endsWith("...");
    }
}
