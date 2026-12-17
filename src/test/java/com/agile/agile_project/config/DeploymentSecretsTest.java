package com.agile.agile_project.config;

import org.junit.jupiter.api.Test;
import org.yaml.snakeyaml.Yaml;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** Les fichiers de deploiement fournissent les cles a l'API sans jamais en contenir la valeur. */
class DeploymentSecretsTest {

    @SuppressWarnings("unchecked")
    private static <T> T lire(Object noeud, Object... chemin) {
        for (Object cle : chemin) {
            noeud = cle instanceof Integer i ? ((List<Object>) noeud).get(i) : ((Map<String, Object>) noeud).get(cle);
        }
        return (T) noeud;
    }

    private static Object yaml(String fichier) throws IOException {
        return new Yaml().load(Files.readString(Path.of(fichier)));
    }

    private static Map<String, Object> variableDeLApi(String nom) throws IOException {
        List<Map<String, Object>> env = lire(yaml("k8s/api-deployment.yaml"),
                "spec", "template", "spec", "containers", 0, "env");
        return env.stream().filter(v -> nom.equals(v.get("name"))).findFirst().orElseThrow();
    }

    @Test
    void kubernetesLitLaCleJwtDansLeSecret() throws IOException {
        Map<String, Object> variable = variableDeLApi("JWT_SECRET");

        assertThat(variable).doesNotContainKey("value");
        assertThat(DeploymentSecretsTest.<Map<String, Object>>lire(variable, "valueFrom", "secretKeyRef"))
                .isEqualTo(Map.of("name", "agile-secrets", "key", "JWT_SECRET"));
    }

    @Test
    void kubernetesLitLaCleAnthropicDansLeSecretSansLExiger() throws IOException {
        Map<String, Object> variable = variableDeLApi("ANTHROPIC_API_KEY");

        assertThat(variable).doesNotContainKey("value");
        assertThat(DeploymentSecretsTest.<Map<String, Object>>lire(variable, "valueFrom", "secretKeyRef"))
                .isEqualTo(Map.of("name", "agile-secrets", "key", "ANTHROPIC_API_KEY", "optional", true));
    }

    @Test
    void lesModelesNeContiennentAucuneValeurUtilisable() throws IOException {
        Map<String, String> secret = lire(yaml("k8s/secret.example.yaml"), "stringData");

        assertThat(secret).containsEntry("JWT_SECRET", "a-remplacer").containsEntry("ANTHROPIC_API_KEY", "");
        assertThat(Files.readAllLines(Path.of(".env.example"))).contains("JWT_SECRET=", "ANTHROPIC_API_KEY=");
    }

    @Test
    void dockerComposeExigeLaCleJwt() throws IOException {
        String valeur = lire(yaml("docker-compose.yml"), "services", "app", "environment", "JWT_SECRET");

        assertThat(valeur).startsWith("${JWT_SECRET:?");
    }
}
