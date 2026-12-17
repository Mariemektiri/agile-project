package com.agile.agile_project.generation;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;

/**
 * Limite quotidienne des appels payants au LLM, par utilisateur et au total.
 * Les compteurs sont en base : ils survivent a un redemarrage et sont communs a toutes les instances.
 */
@Component
public class GenerationQuota {

    private static final String TOTAL = "total";

    private final JdbcTemplate jdbcTemplate;
    private final Clock clock;
    private final int limitePerUser;
    private final int limiteTotale;

    public GenerationQuota(JdbcTemplate jdbcTemplate, Clock clock,
                           @Value("${story-generation.daily-limit-per-user:3}") int limitePerUser,
                           @Value("${story-generation.daily-limit-total:30}") int limiteTotale) {
        this.jdbcTemplate = jdbcTemplate;
        this.clock = clock;
        this.limitePerUser = limitePerUser;
        this.limiteTotale = limiteTotale;
    }

    /**
     * Reserve un appel AVANT de le faire : un appel qui echoue ensuite reste compte, car il a pu
     * etre facture. Transaction a part, validee avant l'appel ; un refus annule les deux compteurs.
     *
     * @throws GenerationQuotaExceededException si l'une des deux limites est atteinte
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void reserver(String username) {
        LocalDate jour = LocalDate.now(clock);
        // Toujours le total en premier : le meme ordre de verrouillage pour tous evite les interblocages
        if (!incrementer(jour, TOTAL, limiteTotale)) {
            throw new GenerationQuotaExceededException(
                    "Limite de " + limiteTotale + " générations par IA par jour atteinte pour l'ensemble des utilisateurs");
        }
        if (!incrementer(jour, "user:" + username, limitePerUser)) {
            throw new GenerationQuotaExceededException(
                    "Limite de " + limitePerUser + " générations par IA par jour et par utilisateur atteinte");
        }
    }

    /** La condition est dans le UPDATE : deux requetes simultanees ne peuvent pas prendre la meme place. */
    private boolean incrementer(LocalDate jour, String compteur, int limite) {
        // ON DUPLICATE KEY prend tout de suite un verrou exclusif ; avec INSERT IGNORE (verrou partage),
        // deux requetes simultanees se bloqueraient mutuellement au moment du UPDATE
        jdbcTemplate.update("INSERT INTO generation_usage (usage_day, counter, used) VALUES (?, ?, 0) "
                + "ON DUPLICATE KEY UPDATE used = used", jour, compteur);
        return jdbcTemplate.update("UPDATE generation_usage SET used = used + 1 "
                + "WHERE usage_day = ? AND counter = ? AND used < ?", jour, compteur, limite) == 1;
    }
}
