package com.agile.agile_project.generation;

import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class UserStoryGenerationServiceTest {

    /** Client simule : renvoie une reponse fixe ou echoue, et memorise les appels. */
    static class FakeGenerator implements UserStoryGenerator {
        final List<String> appels = new ArrayList<>();
        private final List<GeneratedUserStory> reponse;
        private final boolean enPanne;

        FakeGenerator(List<GeneratedUserStory> reponse, boolean enPanne) {
            this.reponse = reponse;
            this.enPanne = enPanne;
        }

        @Override public String name() { return "faux-modele"; }
        @Override public boolean isConfigured() { return true; }

        @Override
        public List<GeneratedUserStory> generate(String description) {
            appels.add(description);
            if (enPanne) {
                throw new GenerationUnavailableException("panne simulee");
            }
            return reponse;
        }
    }

    private static final GeneratedUserStory STORY = new GeneratedUserStory(
            "Connexion", "En tant que membre, je veux me connecter afin d'acceder au backlog", "Erreur si mot de passe faux");

    @Test
    void renvoieLesSuggestionsDuLlmMarqueesARelire() {
        FakeGenerator llm = new FakeGenerator(List.of(STORY), false);
        UserStoryGenerationService service = new UserStoryGenerationService(llm, false, 4000);

        UserStorySuggestions result = service.suggest("  Les membres doivent pouvoir se connecter.  ");

        assertThat(result.source()).isEqualTo(UserStorySuggestions.Source.LLM);
        assertThat(result.generator()).isEqualTo("faux-modele");
        assertThat(result.reviewRequired()).isTrue();
        assertThat(result.notice()).contains("Product Owner");
        assertThat(result.stories()).containsExactly(STORY);
        assertThat(llm.appels).containsExactly("Les membres doivent pouvoir se connecter.");
    }

    @Test
    void refuseUneDescriptionVideOuTropLongueSansAppelerLeLlm() {
        FakeGenerator llm = new FakeGenerator(List.of(STORY), false);
        UserStoryGenerationService service = new UserStoryGenerationService(llm, false, 20);

        assertThatThrownBy(() -> service.suggest("   ")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.suggest(null)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.suggest("x".repeat(21))).isInstanceOf(IllegalArgumentException.class);
        assertThat(llm.appels).isEmpty();
    }

    @Test
    void sansModeDeSecoursUnePanneDuLlmRemonte() {
        UserStoryGenerationService service =
                new UserStoryGenerationService(new FakeGenerator(List.of(), true), false, 4000);

        assertThatThrownBy(() -> service.suggest("Les membres doivent pouvoir se connecter"))
                .isInstanceOf(GenerationUnavailableException.class)
                .hasMessage("panne simulee");
    }

    @Test
    void avecModeDeSecoursUnePanneDuLlmBasculeSurLesRegles() {
        UserStoryGenerationService service =
                new UserStoryGenerationService(new FakeGenerator(List.of(), true), true, 4000);

        UserStorySuggestions result = service.suggest("Les membres doivent pouvoir se connecter.");

        assertThat(result.source()).isEqualTo(UserStorySuggestions.Source.FALLBACK);
        assertThat(result.reviewRequired()).isTrue();
        assertThat(result.stories()).extracting(GeneratedUserStory::description)
                .containsExactly("En tant qu'utilisateur, je veux les membres doivent pouvoir se connecter");
    }
}
