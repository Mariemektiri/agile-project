package com.agile.agile_project.generation;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Teste le vrai client SDK contre un serveur HTTP local qui simule l'API Messages :
 * aucun appel reseau externe, aucune cle reelle.
 */
class AnthropicUserStoryGeneratorTest {

    private HttpServer server;
    private final AtomicReference<String> corpsRecu = new AtomicReference<>();
    private final AtomicReference<String> cleRecue = new AtomicReference<>();
    private final AtomicReference<String> betaRecu = new AtomicReference<>();
    private final AtomicInteger appels = new AtomicInteger();
    private volatile int statut = 200;
    private volatile String reponse = "";

    @BeforeEach
    void demarrerLeFauxServeur() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/messages", exchange -> {
            appels.incrementAndGet();
            corpsRecu.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            cleRecue.set(exchange.getRequestHeaders().getFirst("Authorization"));
            betaRecu.set(exchange.getRequestHeaders().getFirst("anthropic-beta"));
            byte[] bytes = reponse.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(statut, bytes.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(bytes);
            }
        });
        server.start();
    }

    @AfterEach
    void arreterLeFauxServeur() {
        server.stop(0);
    }

    private AnthropicUserStoryGenerator generateur() {
        return generateur("claude-opus-5-5");
    }

    private AnthropicUserStoryGenerator generateur(String modele) {
        return new AnthropicUserStoryGenerator("cle-de-test",
                "http://127.0.0.1:" + server.getAddress().getPort(), modele, 10);
    }

    private static String message(String stopReason, String texte) {
        String texteJson = texte.replace("\\", "\\\\").replace("\"", "\\\"");
        return """
                {"id":"msg_test","type":"message","role":"assistant","model":"claude-opus-5-5",
                 "content":[{"type":"text","text":"%s"}],
                 "stop_reason":"%s","stop_sequence":null,
                 "usage":{"input_tokens":12,"output_tokens":34}}
                """.formatted(texteJson, stopReason);
    }

    @Test
    void sansCleLeGenerateurEstNonConfigure() {
        AnthropicUserStoryGenerator sansCle = new AnthropicUserStoryGenerator("", "http://127.0.0.1:1", "m", 10);

        assertThat(sansCle.isConfigured()).isFalse();
        assertThatThrownBy(() -> sansCle.generate("texte")).isInstanceOf(GenerationUnavailableException.class);
    }

    @Test
    void envoieLaRequeteAttendueEtLitLaReponseStructuree() {
        reponse = message("end_turn", """
                {"stories":[{"title":"Connexion","description":"En tant que membre, je veux me connecter afin d'acceder au backlog","acceptanceCriteria":"Refus si mot de passe faux"}]}""");

        List<GeneratedUserStory> stories = generateur().generate("Les membres doivent pouvoir se connecter");

        assertThat(stories).containsExactly(new GeneratedUserStory("Connexion",
                "En tant que membre, je veux me connecter afin d'acceder au backlog", "Refus si mot de passe faux"));
        assertThat(cleRecue.get()).isEqualTo("Bearer cle-de-test");
        assertThat(betaRecu.get()).contains("server-side-fallback-2026-07-01");
        assertThat(corpsRecu.get())
                .contains("\"model\":\"claude-opus-5-5\"")
                .contains("\"fallbacks\":\"default\"")
                .contains("\"output_config\"")
                .contains("<description>\\nLes membres doivent pouvoir se connecter\\n</description>");
    }

    @Test
    void haikuEstAppeleSansModeleDeRepli() {
        reponse = message("end_turn", "{\"stories\":[]}");

        generateur("claude-haiku-5-5").generate("texte");

        assertThat(corpsRecu.get()).contains("\"model\":\"claude-haiku-5-5\"").doesNotContain("fallbacks");
        assertThat(String.valueOf(betaRecu.get())).doesNotContain("server-side-fallback");
    }

    @Test
    void uneErreurTemporaireNEstPasRejouee() {
        statut = 529;
        reponse = """
                {"type":"error","error":{"type":"overloaded_error","message":"surcharge"}}""";

        assertThatThrownBy(() -> generateur().generate("texte")).isInstanceOf(GenerationUnavailableException.class);
        assertThat(appels).hasValue(1);
    }

    @Test
    void unRefusDuModeleRendLaGenerationIndisponible() {
        reponse = message("refusal", "");

        assertThatThrownBy(() -> generateur().generate("texte"))
                .isInstanceOf(GenerationUnavailableException.class)
                .hasMessageContaining("refuse");
    }

    @Test
    void uneReponseTronqueeRendLaGenerationIndisponible() {
        reponse = message("max_tokens", "{\"stories\":[");

        assertThatThrownBy(() -> generateur().generate("texte"))
                .isInstanceOf(GenerationUnavailableException.class)
                .hasMessageContaining("incomplete");
    }

    @Test
    void uneErreurDeLApiRendLaGenerationIndisponible() {
        statut = 400;
        reponse = """
                {"type":"error","error":{"type":"invalid_request_error","message":"requete invalide"}}""";

        assertThatThrownBy(() -> generateur().generate("texte"))
                .isInstanceOf(GenerationUnavailableException.class)
                .hasMessageContaining("Erreur de l'API");
    }
}
