package com.agile.agile_project.security;

import com.agile.agile_project.model.User;
import com.agile.agile_project.model.enums.Role;
import io.jsonwebtoken.security.SignatureException;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtUtilTest {

    private static final User BOB = new User(1L, "bob", "bob@example.com", "x", Role.DEV);

    private final ApplicationContextRunner runner =
            new ApplicationContextRunner().withUserConfiguration(JwtUtil.class);

    @Test
    void lApplicationRefuseDeDemarrerSansCle() {
        for (String absente : new String[]{"", "   "}) {
            runner.withPropertyValues("JWT_SECRET=" + absente).run(context -> assertThat(context)
                    .hasFailed().getFailure().rootCause()
                    .isInstanceOf(IllegalStateException.class)
                    .hasMessageContaining("JWT_SECRET n'est pas défini"));
        }
    }

    @Test
    void lApplicationRefuseDeDemarrerAvecUneCleTropCourteSansLaReveler() {
        String cle31 = "c".repeat(31);

        runner.withPropertyValues("JWT_SECRET=" + cle31).run(context -> assertThat(context)
                .hasFailed().getFailure().rootCause()
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("trop court")
                .hasMessageNotContaining(cle31));
    }

    @Test
    void uneCleDe32CaracteresSuffit() {
        runner.withPropertyValues("JWT_SECRET=" + "c".repeat(32)).run(context -> {
            assertThat(context).hasNotFailed();
            JwtUtil jwtUtil = context.getBean(JwtUtil.class);
            assertThat(jwtUtil.extractUsername(jwtUtil.generateToken(BOB))).isEqualTo("bob");
        });
    }

    @Test
    void unJetonSigneAvecUneAutreCleEstRefuse() {
        String jeton = new JwtUtil("a".repeat(32)).generateToken(BOB);

        assertThatThrownBy(() -> new JwtUtil("b".repeat(32)).extractUsername(jeton))
                .isInstanceOf(SignatureException.class);
    }
}
