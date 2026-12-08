# Agile Project API

[![CI](https://github.com/Mariemektiri/agile-project/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/Mariemektiri/agile-project/actions/workflows/ci.yml)

API REST de gestion de projets Agile (Scrum) : epics, user stories, product backlog, sprint backlog, sprints et tâches, avec authentification JWT et contrôle d'accès par rôles.

## Technologies

- Java 17, Spring Boot, Spring Data JPA, Spring Security
- MySQL (H2 en mémoire pour les tests)
- JWT (jjwt), documentation OpenAPI / Swagger
- JUnit 5 et Mockito
- Docker, Docker Compose, GitHub Actions

## Architecture

Architecture en couches : `controller` → `service` → `repository`, avec des DTO pour les échanges et une gestion centralisée des erreurs (`GlobalExceptionHandler`).

Deux patrons de conception sont utilisés :

- **Strategy** (`strategy/moscow`) : la priorisation MoSCoW (MUST, SHOULD, COULD, WONT) est appliquée par une stratégie dédiée à chaque niveau.
- **Observer** (`event` et `observer`) : un événement est publié à chaque changement de statut d'une user story, et des observateurs réagissent.

Règle métier : une user story ne peut pas passer à `DONE` si elle n'a aucune tâche.

## Rôles

| Rôle | Description |
|------|-------------|
| `PO` | Product Owner : crée le product backlog et les user stories |
| `SCRUM_MASTER` | Gère les sprints et les utilisateurs |
| `DEV` | Développeur : crée et met à jour les tâches |

## Endpoints principaux

| Ressource | Chemin |
|-----------|--------|
| Authentification | `POST /api/auth/register`, `POST /api/auth/login` |
| Utilisateurs | `/api/users` |
| Epics | `/api/epics` |
| Product backlogs | `/api/product-backlogs` |
| Sprint backlogs | `/api/sprint-backlogs` |
| Sprints | `/api/sprints` |
| User stories | `/api/user-stories` (dont `PUT /{id}/status`, `/priority`, `/moscow`, `/assign-to-sprint`) |
| Tâches | `/api/tasks` (dont `PUT /{taskId}/assign/{devId}` et `/{id}/status`) |

La documentation interactive est disponible sur `http://localhost:8080/swagger-ui/index.html`.

## Lancer le projet

### Avec Docker Compose

```bash
docker compose up --build
```

Le mot de passe MySQL se définit avec la variable `DB_PASSWORD` (valeur par défaut : `changeme`) :

```bash
DB_PASSWORD=monMotDePasse docker compose up --build
```

### En local

Il faut un serveur MySQL. La connexion se configure par variables d'environnement :

| Variable | Valeur par défaut |
|----------|-------------------|
| `DB_URL` | `jdbc:mysql://localhost:3306/agile_db?createDatabaseIfNotExist=true` |
| `DB_USERNAME` | `root` |
| `DB_PASSWORD` | (vide) |

```bash
./mvnw spring-boot:run
```

## Santé et métriques

Les endpoints Actuator sont servis sur un port dédié, `8081` (variable `MANAGEMENT_PORT`), distinct du port de l'API (`8080`) :

| Endpoint | Contenu |
|----------|---------|
| `GET :8081/actuator/health` | état de l'application et de la base (utilisé par les sondes Kubernetes) |
| `GET :8081/actuator/prometheus` | métriques Micrometer au format Prometheus (requêtes HTTP avec histogramme de latence, JVM, pool de connexions…) |

En Kubernetes, ce port est exposé par le Service `agile-api` (port `management`) mais n'est pas routé par l'Ingress.

Le dossier `monitoring/` contient le ServiceMonitor pour Prometheus, les valeurs Helm de `kube-prometheus-stack` et un dashboard Grafana (`grafana-dashboard.json` : requêtes par seconde, latence p95 et moyenne, erreurs 5xx, mémoire JVM).

## Tests

```bash
./mvnw test
```

Les tests utilisent une base H2 en mémoire et ne nécessitent pas MySQL.

La couverture est mesurée par JaCoCo pendant `./mvnw verify` ; le rapport HTML est généré dans `target/site/jacoco/index.html`.

## Intégration continue

Le workflow `.github/workflows/ci.yml` contient trois jobs :

| Job | Déclenchement | Rôle |
|-----|---------------|------|
| `tests` | push sur `master`, tag `v*`, pull request, lancement manuel | `mvn -B verify` avec cache Maven ; publie le rapport JaCoCo en artefact (`rapport-jacoco`) et le taux de couverture des lignes dans le résumé du run |
| `image` | après `tests` | construit l'image Docker ; hors pull request, la pousse sur `ghcr.io/mariemektiri/agile-project:<sha du commit>` |
| `deploy` | lancement manuel (`workflow_dispatch`) ou tag `v*` | crée un cluster kind éphémère dans le runner, y déploie `k8s/` avec l'image du commit, attend que MySQL et l'API soient prêts puis appelle `/actuator/health` |

Le job `deploy` vérifie que le déploiement Kubernetes fonctionne ; il ne déploie pas sur un cluster permanent. Les mots de passe du Secret y sont générés aléatoirement à chaque exécution.
