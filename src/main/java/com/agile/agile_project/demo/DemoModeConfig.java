package com.agile.agile_project.demo;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.Set;

/** Mode demo (DEMO_MODE=true) : donnees reinitialisees chaque nuit, comptes proteges. */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "DEMO_MODE", havingValue = "true")
public class DemoModeConfig implements WebMvcConfigurer, SmartInitializingSingleton {

    private static final Logger log = LoggerFactory.getLogger(DemoModeConfig.class);

    private final DemoDataService demoDataService;

    public DemoModeConfig(DemoDataService demoDataService) {
        this.demoDataService = demoDataService;
    }

    /** Avant l'ouverture du port HTTP : aucun visiteur ne voit les donnees de la veille. */
    @Override
    public void afterSingletonsInstantiated() {
        resetIfStale();
    }

    /**
     * Verification frequente plutot qu'une heure fixe : l'hebergeur met l'API en veille, et une
     * tache prevue a 3 h serait simplement manquee.
     */
    @Scheduled(initialDelay = 300_000, fixedDelay = 300_000)
    void verifier() {
        resetIfStale();
    }

    private void resetIfStale() {
        if (demoDataService.resetIfStale()) {
            log.info("Mode démo : données réinitialisées");
        }
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        // Comptes : ni inscription, ni creation, ni modification (mot de passe compris), ni suppression
        registry.addInterceptor(new RefuserSauf(Set.of("GET", "HEAD", "OPTIONS")))
                .addPathPatterns("/api/auth/register", "/api/users/**");
        // Aucune suppression ailleurs : un visiteur ne doit pas vider la demo pour les suivants
        registry.addInterceptor(new RefuserSauf(Set.of("GET", "HEAD", "OPTIONS", "POST", "PUT", "PATCH")));
    }

    /** Refuse (403 DEMO_MODE) toute methode HTTP hors de la liste. */
    private record RefuserSauf(Set<String> methodes) implements HandlerInterceptor {
        @Override
        public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
            if (!methodes.contains(request.getMethod())) {
                throw new DemoModeException();
            }
            return true;
        }
    }
}
