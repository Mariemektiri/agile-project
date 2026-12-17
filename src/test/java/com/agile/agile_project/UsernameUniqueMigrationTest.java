package com.agile.agile_project;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Migration V4 sur une base qui contient deja des noms en double (possible avant la contrainte). */
class UsernameUniqueMigrationTest {

    private static final String SCHEMA = "migration_v4";

    private static DriverManagerDataSource dataSource(String schema) {
        var mysql = AbstractMySqlIntegrationTest.MYSQL;
        String url = "jdbc:mysql://" + mysql.getHost() + ":" + mysql.getMappedPort(3306) + "/" + schema
                + "?allowPublicKeyRetrieval=true&useSSL=false";
        return new DriverManagerDataSource(url, "root", mysql.getPassword());
    }

    @Test
    void lesDoublonsSontRenommesPuisInterdits() {
        new JdbcTemplate(dataSource("")).execute("CREATE DATABASE " + SCHEMA);
        var dataSource = dataSource(SCHEMA);
        var jdbc = new JdbcTemplate(dataSource);

        Flyway.configure().dataSource(dataSource).target("3").load().migrate();
        // MySQL compare sans tenir compte de la casse : "Alice" est un doublon de "alice"
        jdbc.execute("INSERT INTO `user` (`username`, `email`) VALUES "
                + "('alice', '1'), ('bob', '2'), ('alice', '3'), ('Alice', '4'), (NULL, '5'), (NULL, '6')");

        Flyway.configure().dataSource(dataSource).load().migrate();

        assertThat(jdbc.queryForList("SELECT `username` FROM `user` ORDER BY `id`", String.class))
                .containsExactly("alice", "bob", "alice-doublon-3", "Alice-doublon-4", null, null);
        assertThatThrownBy(() -> jdbc.execute("INSERT INTO `user` (`username`) VALUES ('bob')"))
                .isInstanceOf(DuplicateKeyException.class)
                .hasMessageContaining("uk_user_username");
    }
}
