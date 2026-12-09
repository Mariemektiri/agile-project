package com.agile.agile_project;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.mysql.MySQLContainer;

import java.sql.Statement;
import java.util.List;

/**
 * Base des tests d'integration : contexte Spring complet sur une vraie base MySQL 8.0
 * demarree par Testcontainers. Le conteneur est demarre une seule fois et partage par
 * toutes les classes de test (le contexte Spring en cache garde ainsi une connexion valide) ;
 * il est supprime en fin de JVM par Testcontainers. Les tables sont videes avant chaque test.
 */
@SpringBootTest
public abstract class AbstractMySqlIntegrationTest {

    @ServiceConnection
    static final MySQLContainer MYSQL = new MySQLContainer("mysql:8.0");

    static {
        MYSQL.start();
    }

    private static final List<String> TABLES = List.of(
            "status_history", "task", "user_story", "epic", "sprint_backlog", "sprint", "product_backlog", "`user`");

    @Autowired
    protected JdbcTemplate jdbcTemplate;

    @BeforeEach
    void viderLesTables() {
        jdbcTemplate.execute((ConnectionCallback<Void>) connection -> {
            try (Statement st = connection.createStatement()) {
                st.execute("SET FOREIGN_KEY_CHECKS = 0");
                for (String table : TABLES) {
                    st.execute("TRUNCATE TABLE " + table);
                }
                st.execute("SET FOREIGN_KEY_CHECKS = 1");
            }
            return null;
        });
    }
}
