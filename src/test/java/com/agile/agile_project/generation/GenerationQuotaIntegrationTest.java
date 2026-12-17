package com.agile.agile_project.generation;

import com.agile.agile_project.AbstractMySqlIntegrationTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Limites quotidiennes sur une vraie base : 3 par utilisateur, 30 au total. */
class GenerationQuotaIntegrationTest extends AbstractMySqlIntegrationTest {

    @Autowired private PlatformTransactionManager transactionManager;
    @Autowired private GenerationQuota quotaParDefaut;

    @BeforeEach
    void compteursAZero() {
        jdbcTemplate.update("DELETE FROM generation_usage");
    }

    private GenerationQuota quota(String instant) {
        return new GenerationQuota(jdbcTemplate, Clock.fixed(Instant.parse(instant), ZoneOffset.UTC), 3, 30);
    }

    /** Hors de Spring, @Transactional ne s'applique pas : la transaction est ouverte ici. */
    private void reserver(GenerationQuota quota, String username) {
        new TransactionTemplate(transactionManager).executeWithoutResult(s -> quota.reserver(username));
    }

    private int total() {
        return jdbcTemplate.queryForObject(
                "SELECT COALESCE(SUM(used), 0) FROM generation_usage WHERE counter = 'total'", Integer.class);
    }

    @Test
    void parDefautTroisGenerationsParUtilisateurEtUnRefusNeConsommePasLeTotal() {
        for (int i = 0; i < 3; i++) {
            quotaParDefaut.reserver("alice");
        }
        assertThatThrownBy(() -> quotaParDefaut.reserver("alice"))
                .isInstanceOf(GenerationQuotaExceededException.class).hasMessageContaining("3");
        assertThatThrownBy(() -> quotaParDefaut.reserver("ALICE")).isInstanceOf(GenerationQuotaExceededException.class);
        assertThat(total()).isEqualTo(3);

        quotaParDefaut.reserver("bob"); // la limite d'alice ne bloque pas bob
        assertThat(total()).isEqualTo(4);
    }

    @Test
    void parDefautTrenteGenerationsAuTotal() {
        for (int i = 0; i < 30; i++) {
            quotaParDefaut.reserver("user" + i);
        }
        assertThatThrownBy(() -> quotaParDefaut.reserver("nouveau"))
                .isInstanceOf(GenerationQuotaExceededException.class).hasMessageContaining("30");
    }

    @Test
    void lesCompteursRepartentAZeroLeLendemain() {
        for (int i = 0; i < 3; i++) {
            reserver(quota("2026-06-10T12:00:00Z"), "alice");
        }
        assertThatThrownBy(() -> reserver(quota("2026-06-10T23:59:59Z"), "alice"))
                .isInstanceOf(GenerationQuotaExceededException.class);

        reserver(quota("2026-06-11T00:00:00Z"), "alice");
    }

    @Test
    void desDemandesSimultaneesNeDepassentPasLaLimite() throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(8);
        try {
            Callable<Boolean> demande = () -> {
                try {
                    quotaParDefaut.reserver("alice");
                    return true;
                } catch (GenerationQuotaExceededException e) {
                    return false;
                }
            };
            List<Future<Boolean>> demandes = new ArrayList<>();
            for (int i = 0; i < 40; i++) {
                demandes.add(pool.submit(demande));
            }
            int acceptees = 0;
            for (Future<Boolean> d : demandes) {
                acceptees += d.get() ? 1 : 0;
            }
            assertThat(acceptees).isEqualTo(3);
            assertThat(total()).isEqualTo(3);
        } finally {
            pool.shutdownNow();
        }
    }
}
