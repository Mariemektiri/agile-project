# Agile Project

[![CI](https://github.com/Mariemektiri/agile-project/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/Mariemektiri/agile-project/actions/workflows/ci.yml)

Application de gestion de projets Agile (Scrum) : une API REST Spring Boot et une interface web Next.js. Elle couvre le product backlog, les epics, les user stories, les sprints et les tâches, avec une authentification JWT et des droits par rôle. Elle se lance avec Docker Compose ou sur Kubernetes, et expose des métriques Prometheus visualisées dans Grafana.

![Tableau de bord d'un sprint](docs/screenshots/tableau-de-bord.png)

## Sommaire

- [Présentation](#présentation)
- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Installation](#installation)
- [Tests](#tests)
- [Captures d'écran](#captures-décran)
- [Limites connues](#limites-connues)

## Présentation

Une équipe Scrum y suit son travail, du product backlog jusqu'au burndown du sprint. Chaque membre se connecte avec un rôle, qui détermine ce qu'il voit et ce qu'il peut modifier, dans l'API comme dans l'interface.

### Rôles

| Rôle | Description |
|------|-------------|
| `PO` | Product Owner : crée le product backlog, les epics et les user stories |
| `SCRUM_MASTER` | Gère les sprints, les utilisateurs et l'affectation des tâches |
| `DEV` | Développeur : crée les tâches et met à jour leur statut |

### Règles métier

- Une user story ne peut pas passer à `DONE` si elle n'a aucune tâche (réponse `400`).
- `storyPoints` est facultatif ; s'il est fourni, il doit être un entier strictement positif (réponse `400` `VALIDATION_ERROR`).
- Une tâche ne peut être affectée qu'à un utilisateur de rôle `DEV` (réponse `400`).
- Le mot de passe est chiffré (BCrypt) et n'apparaît jamais dans les réponses.
- Un nom d'utilisateur est unique, sans tenir compte de la casse (réponse `409` `USERNAME_ALREADY_TAKEN`).
- Sans jeton, ou avec un jeton expiré ou invalide, l'API répond `401` ; avec un rôle insuffisant, `403`.

## Fonctionnalités

### Interface web

- **Connexion** : le JWT renvoyé par l'API est gardé dans un cookie httpOnly, illisible par le JavaScript du navigateur. Les pages sont protégées et chaque rôle arrive sur sa page : projets pour le PO et le Scrum Master, sprint en cours pour le développeur.
- **Projets** : liste et création des projets (product backlogs), des epics et des user stories.
- **Backlog** : recherche, filtres par statut, priorité MoSCoW et epic, tri. Les stories se réordonnent par glisser-déposer, à la souris ou au clavier, et leur priorité MoSCoW se change depuis la liste.
- **Sprint en cours** : tableau à trois colonnes (À faire, En cours, Terminé). Les cartes se déplacent par glisser-déposer ou avec des boutons utilisables au clavier, et la barre d'avancement montre la part des tâches terminées et le temps écoulé. Le Scrum Master crée les sprints et y affecte les stories.
- **Tableau de bord** : stories du sprint par statut, vélocité par sprint (nombre de stories terminées) et burndown calculé par l'API. Chaque graphique a un tableau « Voir les données ».
- **Accessibilité et responsive** : libellés sur tous les champs, contrastes vérifiés avec axe-core, navigation au clavier, mise en page adaptée aux écrans de 375 px.

Le détail des pages, des droits et des choix techniques est dans [frontend/README.md](frontend/README.md).

### API REST

| Ressource | Chemin |
|-----------|--------|
| Authentification | `POST /api/auth/register`, `POST /api/auth/login` (renvoie le JWT) |
| Utilisateurs | `/api/users` |
| Epics | `/api/epics` |
| Product backlogs | `/api/product-backlogs` |
| Sprint backlogs | `/api/sprint-backlogs` |
| Sprints | `/api/sprints` (dont `GET /{id}/burndown`, ouvert à tous les rôles authentifiés) |
| User stories | `/api/user-stories` (dont `PUT /{id}/status`, `/priority`, `/moscow`, `/assign-to-sprint`, et `POST /generate`) |
| Tâches | `/api/tasks` (dont `PUT /{taskId}/assign/{devId}` et `/{id}/status`) |

Les appels (sauf inscription et login) demandent l'en-tête `Authorization: Bearer <jwt>`. La documentation interactive est servie par Swagger UI sur `/swagger-ui/index.html`. Une copie de la spécification OpenAPI est versionnée dans [docs/openapi.json](docs/openapi.json) ; elle s'importe dans Postman ou Insomnia :

![Swagger UI](docs/screenshots/swagger-ui.png)

### Historique des statuts et burndown

#### Historique

Chaque changement de statut d'une user story est enregistré dans `status_history` : story, ancien statut, nouveau statut, date et nom de l'utilisateur authentifié. La création d'une story avec un statut est enregistrée aussi, avec un ancien statut vide. Un statut inchangé ou un changement refusé (par exemple `DONE` sans tâche) ne crée pas de ligne. L'enregistrement se fait dans la même transaction que le changement de statut. La date est celle du fuseau horaire du serveur.

#### Burndown

`GET /api/sprints/{id}/burndown` renvoie, pour chaque jour du sprint (début et fin inclus) :

- `remaining` : le travail restant réel en fin de journée, c'est-à-dire la somme des stories du sprint qui ne sont pas `DONE` à ce moment-là d'après l'historique ; vide pour un jour futur ;
- `ideal` : la ligne idéale, qui descend linéairement du total le premier jour à 0 le dernier jour (arrondie à 2 décimales).

L'unité (`unit`) est `STORY_POINTS` si au moins une story du sprint a des `storyPoints` ; une story sans estimation compte alors pour 1. Sinon l'unité est `STORIES` (nombre de stories).

```bash
curl http://localhost:8080/api/sprints/1/burndown -H "Authorization: Bearer <jwt>"
```

```json
{"sprintId":1,"startDate":"2026-03-02","endDate":"2026-03-06","unit":"STORY_POINTS","total":11,
 "excludedStoryIds":[5],
 "days":[{"date":"2026-03-02","remaining":11,"ideal":11.0},{"date":"2026-03-03","remaining":6,"ideal":8.25},
         {"date":"2026-03-04","remaining":5,"ideal":5.5},{"date":"2026-03-05","remaining":3,"ideal":2.75},
         {"date":"2026-03-06","remaining":null,"ideal":0.0}]}
```

Cet exemple est le scénario de référence des tests (`BurndownCalculatorTest`, `BurndownIntegrationTest`), calculé à la main dans le commentaire de la classe de test.

Réponses d'erreur : `404` si le sprint n'existe pas, `400` si le sprint n'a pas de dates ou si la fin précède le début, `403` sans jeton.

#### Données antérieures à l'historique

Les changements faits avant la migration V2 n'ont pas de date. Le calcul les traite ainsi :

- une story `DONE` **sans aucun historique** a une date de fin inconnue. Elle est exclue du total et du restant, et son identifiant est listé dans `excludedStoryIds` ;
- une story non terminée sans historique est comptée comme restante tous les jours ;
- pour une story qui a un historique, le statut avant son premier changement enregistré est l'ancien statut de ce changement.

Il n'existe pas d'historique des affectations aux sprints. Le burndown prend les stories affectées au sprint au moment de l'appel, comme si elles l'étaient depuis le premier jour.

### Génération de user stories

`POST /api/user-stories/generate` (rôle `PO`) propose des user stories à partir d'une description libre :

```bash
curl -X POST http://localhost:8080/api/user-stories/generate \
  -H "Authorization: Bearer <jwt>" -H "Content-Type: application/json" \
  -d '{"description":"Les membres doivent pouvoir exporter le backlog en CSV."}'
```

Réponse : `source` (`LLM` ou `FALLBACK`), `generator` (modèle ou générateur utilisé), `reviewRequired` (toujours `true`), `notice` et `stories` (`title`, `description`, `acceptanceCriteria`).

> **Limite : les suggestions doivent être relues par le Product Owner.** Elles sont produites automatiquement et peuvent être incomplètes, inexactes ou hors sujet. L'endpoint n'enregistre rien : le Product Owner relit, corrige, puis crée les stories retenues avec `POST /api/user-stories`.

Configuration, uniquement par variables d'environnement (aucune clé dans le dépôt) :

| Variable | Défaut | Rôle |
|----------|--------|------|
| `ANTHROPIC_API_KEY` | (vide) | clé de l'API Messages d'Anthropic ; sans clé, la génération est indisponible |
| `STORY_GENERATION_MODEL` | `claude-opus-5-5` | modèle utilisé |
| `ANTHROPIC_BASE_URL` | `https://api.anthropic.com` | URL de l'API |
| `STORY_GENERATION_TIMEOUT_SECONDS` | `120` | délai maximal d'un appel |
| `STORY_GENERATION_MAX_DESCRIPTION_LENGTH` | `4000` | longueur maximale de la description (au-delà : `400`) |
| `STORY_GENERATION_FALLBACK_ENABLED` | `false` | active le mode de secours |

| Situation | Réponse |
|-----------|---------|
| description vide ou trop longue | `400` |
| rôle autre que `PO` | `403` |
| génération réussie | `200`, `source: "LLM"`, au plus 10 stories |
| clé absente, erreur de l'API, refus du modèle ou réponse tronquée, mode de secours désactivé | `503`, `error: "GENERATION_UNAVAILABLE"` |
| même cas, mode de secours activé | `200`, `source: "FALLBACK"` |

Le **mode de secours** (désactivé par défaut) n'utilise pas de LLM : il découpe la description en phrases et transforme chacune en brouillon « En tant qu'utilisateur, je veux … », avec des critères d'acceptation « À définir par le Product Owner ». C'est une simple reformulation du texte fourni, qui demande encore plus de relecture.

Avec Docker Compose, les variables `ANTHROPIC_API_KEY` et `STORY_GENERATION_FALLBACK_ENABLED` du poste (ou du fichier `.env`) sont transmises au conteneur. Sur Kubernetes, `ANTHROPIC_API_KEY` est lue dans le Secret `agile-secrets` ; si elle est absente, l'API démarre et la génération répond `503`.

Exemple avec le mode de secours :

```bash
STORY_GENERATION_FALLBACK_ENABLED=true docker compose up --build
```

## Stack technique

| Domaine | Outils |
|---------|--------|
| API | Java 17, Spring Boot 4.0.1 (Web MVC, Data JPA, Security, Validation, Actuator) |
| Interface web | Next.js 16.5 (App Router), React 19.3, TypeScript 5, Tailwind CSS 4.3, Recharts 3, dnd-kit, React Hook Form et zod, client typé openapi-fetch |
| Base de données | MySQL 8.0, migrations Flyway |
| Sécurité | JWT (jjwt 0.13.0), BCrypt |
| Documentation d'API | springdoc-openapi 3.0.3 (Swagger UI) |
| Génération de stories | SDK Java officiel d'Anthropic 3.16.0 |
| Observabilité | Micrometer, Prometheus, Grafana (chart Helm `kube-prometheus-stack`) |
| Tests | API : JUnit 5, Mockito, Testcontainers 2.0.3, JaCoCo 0.8.14 ; interface : Vitest 5, React Testing Library, Playwright 1.65, axe-core |
| Conteneurs et déploiement | Docker, Docker Compose, Kubernetes (minikube), Kustomize, Helm |
| CI/CD | GitHub Actions, GitHub Container Registry (ghcr.io) |

### Architecture

```mermaid
flowchart LR
    browser([Navigateur]) --> ingfront[Ingress nginx<br/>app.agile.local]
    client([Client HTTP]) --> ingress[Ingress nginx<br/>agile.local]
    subgraph cluster[Cluster Kubernetes]
        ingfront --> front[Pod agile-frontend<br/>Next.js]
        front -- API_URL --> svc
        ingress --> svc[Service agile-api<br/>port 80]
        svc --> api
        subgraph api[Pod agile-api - Spring Boot]
            direction TB
            sec[Filtre JWT<br/>Spring Security] --> ctrl[Contrôleurs REST]
            ctrl --> srv[Services]
            srv --> repo[Repositories JPA]
        end
        repo --> mysql[(MySQL 8.0<br/>StatefulSet + volume 1 Gi)]
        prom[Prometheus] -- scrape :8081/actuator/prometheus --> api
        graf[Grafana] --> prom
    end
    srv -. optionnel .-> llm[API de LLM<br/>génération de stories]
    gha[GitHub Actions] -- image par commit --> ghcr[(ghcr.io)]
```

Le navigateur ne parle qu'au frontend : le serveur Next.js appelle l'API avec le JWT de la session, conservé dans un cookie httpOnly.

L'API suit une architecture en couches : `controller` → `service` → `repository`, avec des DTO pour certains échanges et une gestion centralisée des erreurs (`GlobalExceptionHandler`). Les endpoints Actuator (santé, métriques) sont servis sur un port dédié, `8081`, qui n'est pas routé par l'Ingress.

Deux patrons de conception sont utilisés :

- **Strategy** (`strategy/moscow`) : la priorisation MoSCoW (MUST, SHOULD, COULD, WONT) est appliquée par une stratégie dédiée à chaque niveau.
- **Observer** (`event` et `observer`) : un événement est publié à chaque changement de statut d'une user story, et des observateurs réagissent. `StatusHistoryObserver` enregistre ce changement dans la table `status_history`.

## Installation

### Avec Docker Compose

```bash
cp .env.example .env      # une seule fois, puis renseigner JWT_SECRET (openssl rand -base64 48)
docker compose up --build
```

`JWT_SECRET` signe les jetons de connexion. Elle est obligatoire : sans elle, Docker Compose s'arrête avec un message explicite. Le fichier `.env` n'est pas versionné.

Trois services démarrent :

- `db` : MySQL 8.0 ;
- `app` : l'API ;
- `frontend` : l'interface Next.js, construite depuis `frontend/Dockerfile`.

L'interface est sur `http://localhost:3000`. Elle appelle l'API par le réseau compose (`API_URL=http://app:8080`). L'API écoute sur `http://localhost:8080` et Actuator sur `http://localhost:8081`. Le mot de passe MySQL se définit avec `DB_PASSWORD` (valeur par défaut : `changeme`) :

```bash
DB_PASSWORD=monMotDePasse docker compose up --build
```

Vérifié avec une base vierge : MySQL est sain, `/actuator/health` répond `200`, le frontend est sain (sa sonde lit `/login`), et les 11 parcours Playwright passent contre cette pile. Sur le poste de test, les ports 3306 et 8080 étaient déjà pris : la vérification a donc remappé les ports côté hôte avec un fichier d'override.

### Données de démonstration

Le script [scripts/donnees-demo.mjs](scripts/donnees-demo.mjs) remplit une base vide avec des données **fictives** : une équipe de quatre personnes inventées, un projet « Réservation de salles de réunion », 3 epics, 16 user stories et 3 sprints (deux terminés, un en cours). Les captures d'écran de ce README ont été prises sur ces données.

```bash
docker compose up -d --build
node scripts/donnees-demo.mjs      # Node 22 ; API attendue sur http://localhost:8080 (variable DEMO_API)
```

Tout est créé par l'API, avec les vrais rôles et les vraies règles métier. Une seule étape passe par la base : l'API date chaque changement de statut de l'instant présent, ce qui donnerait un burndown d'un seul jour. Le script recale donc ensuite en SQL les dates de l'historique des statuts (`status_history`) sur les jours des sprints, via `docker compose exec db`.

| Compte | Rôle |
|--------|------|
| `camille.po` | Product Owner |
| `julien.sm` | Scrum Master |
| `sarah.dev` | Développeur |
| `karim.dev` | Développeur |

Mot de passe commun : `Demo#2026`. Les dates des sprints sont calculées à partir du jour où le script est lancé. Pour repartir de zéro : `docker compose down -v`.

### En local

Il faut un serveur MySQL. La connexion se configure par variables d'environnement :

| Variable | Valeur par défaut |
|----------|-------------------|
| `DB_URL` | `jdbc:mysql://localhost:3306/agile_db?createDatabaseIfNotExist=true` |
| `DB_USERNAME` | `root` |
| `DB_PASSWORD` | (vide) |
| `JWT_SECRET` | aucune : obligatoire, 32 caractères minimum, sinon l'API refuse de démarrer |
| `MANAGEMENT_PORT` | `8081` |

```bash
export JWT_SECRET="$(openssl rand -base64 48)"
./mvnw spring-boot:run
```

Pour l'interface, dans un autre terminal :

```bash
cd frontend
cp .env.example .env.local   # API_URL=http://localhost:8080 si l'API tourne en local
npm install
npm run dev                  # http://localhost:3000
```

### Schéma de la base

Le schéma est créé par les migrations Flyway de `src/main/resources/db/migration`, appliquées au démarrage. Hibernate vérifie seulement que les entités correspondent (`ddl-auto=validate`).

| Version | Contenu |
|---------|---------|
| V1 | schéma initial, identique à celui que Hibernate créait auparavant |
| V2 | table `status_history` |
| V3 | colonne `story_points` sur `user_story` |
| V4 | nom d'utilisateur unique (`uk_user_username`) ; les doublons déjà présents sont renommés en `<nom>-doublon-<id>`, le compte le plus ancien garde son nom |

Une base existante créée avant Flyway est marquée en V1 au premier démarrage (`baseline-on-migrate`), puis reçoit les migrations suivantes. Le passage à V3 a été vérifié sur une copie de la base du cluster minikube.

### Premier appel

```bash
# Inscription puis login (le login renvoie le JWT)
curl -X POST http://localhost:8080/api/auth/register -H "Content-Type: application/json" \
  -d '{"username":"alice","email":"alice@example.com","password":"motdepasse","role":"PO"}'
curl -X POST http://localhost:8080/api/auth/login -H "Content-Type: application/json" \
  -d '{"username":"alice","password":"motdepasse"}'
```

### Déploiement Kubernetes

Les manifestes sont dans `k8s/` :

| Fichier | Contenu |
|---------|---------|
| `namespace.yaml` | namespace `agile-project` |
| `configmap.yaml` | nom de la base, URL JDBC, et pour le frontend `API_URL` (`http://agile-api`) et `COOKIE_SECURE` (`false`) |
| `secret.example.yaml` | modèle du Secret (mots de passe MySQL, `JWT_SECRET`, et `ANTHROPIC_API_KEY` facultative) ; le vrai `secret.yaml` n'est pas versionné |
| `mysql-statefulset.yaml` | StatefulSet MySQL 8.0 avec volume persistant de 1 Gi et Service headless `mysql` |
| `api-deployment.yaml` | Deployment de l'API : initContainer qui attend MySQL, sondes readiness et liveness sur `/actuator/health`, requests et limits de ressources |
| `api-service.yaml` | Service `agile-api` : port `80` (API) et `8081` (Actuator) |
| `ingress.yaml` | Ingress nginx sur l'hôte `agile.local` vers le port `80` du Service |
| `frontend-deployment.yaml` | Deployment du frontend : `API_URL` et `COOKIE_SECURE` lus dans le ConfigMap, sondes readiness et liveness sur `/login`, requests et limits de ressources, exécution non root (uid 1000) sans élévation de privilèges |
| `frontend-service.yaml` | Service `agile-frontend` : port `80` vers le port `3000` du conteneur |
| `frontend-ingress.yaml` | Ingress nginx sur l'hôte `app.agile.local` vers le Service du frontend ; l'Ingress de l'API ne change pas |
| `kustomization.yaml` | liste des manifestes appliqués par `kubectl apply -k k8s` (sans le Secret) |

#### Installation sur minikube

Prérequis : Docker, `kubectl` et `minikube`.

```bash
# 1. Démarrer le cluster et activer l'Ingress
minikube start --driver=docker --cpus=4 --memory=6144
minikube addons enable ingress

# 2. Construire les images et les charger dans minikube
docker build -t agile-project:1.0 .
docker build -t agile-frontend:1.0 frontend
minikube image load agile-project:1.0
minikube image load agile-frontend:1.0

# 3. Créer le Secret : copier le modèle puis remplacer les valeurs "a-remplacer"
#    (JWT_SECRET : openssl rand -base64 48)
cp k8s/secret.example.yaml k8s/secret.yaml

# 4. Déployer
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -k k8s

# 5. Attendre que MySQL, l'API et le frontend soient prêts
kubectl -n agile-project rollout status statefulset/mysql --timeout=300s
kubectl -n agile-project rollout status deployment/agile-api --timeout=400s
kubectl -n agile-project rollout status deployment/agile-frontend --timeout=180s
kubectl -n agile-project get pods
```

Pour déployer une nouvelle version de l'image :

```bash
docker build -t agile-project:1.0 .
minikube image load --overwrite=true agile-project:1.0
kubectl -n agile-project rollout restart deployment/agile-api
```

Même principe pour le frontend, avec `agile-frontend:1.0` et `deployment/agile-frontend`.

![kubectl get pods](docs/screenshots/kubectl-get-pods.png)

#### Vérifier que l'API répond

Via l'Ingress, depuis le nœud minikube :

```bash
minikube ssh "curl -s -H 'Host: agile.local' -H 'Content-Type: application/json' -d '{\"username\":\"demo\",\"email\":\"demo@example.com\",\"password\":\"demo1234\",\"role\":\"PO\"}' http://localhost/api/auth/register"
```

Depuis le poste, avec un port-forward :

```bash
kubectl -n agile-project port-forward svc/agile-api 18080:80 18081:8081
# dans un autre terminal
curl http://localhost:18081/actuator/health
```

Swagger UI est alors disponible sur `http://localhost:18080/swagger-ui/index.html`.

#### Ouvrir l'interface

Le frontend est servi par l'Ingress sur l'hôte `app.agile.local`. Avec le driver Docker, depuis le poste, passer par un port-forward du contrôleur nginx et ajouter `127.0.0.1 app.agile.local` au fichier hosts :

```bash
kubectl -n ingress-nginx port-forward svc/ingress-nginx-controller 18088:80
# puis ouvrir http://app.agile.local:18088
```

L'Ingress sert l'interface en HTTP simple, sur un hôte autre que `localhost`. Le navigateur y refuse un cookie `Secure` : c'est pourquoi le ConfigMap met `COOKIE_SECURE` à `false`. Ce comportement a été vérifié : avec `COOKIE_SECURE=true`, la connexion revient sur `/login`. Avec un Ingress en HTTPS, remettre `true`.

Vérifié sur minikube : le pod est prêt, et les 11 parcours Playwright passent via l'Ingress (`E2E_BASE_URL=http://app.agile.local:18088`). Chrome y résolvait `app.agile.local` vers 127.0.0.1 avec l'option `--host-resolver-rules`, sans modifier le fichier hosts.

### Monitoring

#### Santé et métriques

| Endpoint (port `8081`) | Contenu |
|------------------------|---------|
| `GET /actuator/health` | état de l'application et de la base (utilisé par les sondes Kubernetes) |
| `GET /actuator/prometheus` | métriques Micrometer au format Prometheus : requêtes HTTP avec histogramme de latence, mémoire JVM, pool de connexions HikariCP… |

#### Prometheus et Grafana

Le dossier `monitoring/` contient :

| Fichier | Contenu |
|---------|---------|
| `kube-prometheus-stack-values.yaml` | valeurs Helm : Prometheus lit tous les ServiceMonitor du cluster, Grafana charge les dashboards des ConfigMap portant le label `grafana_dashboard=1` |
| `servicemonitor.yaml` | fait scraper `/actuator/prometheus` (port `management`) toutes les 15 s |
| `grafana-dashboard.json` | dashboard « Agile Project API » : requêtes par seconde, latence (p95 et moyenne), erreurs 5xx par seconde, mémoire JVM |

Installation, après le déploiement de l'API (prérequis : `helm`) :

```bash
# 1. Installer kube-prometheus-stack
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update prometheus-community
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
  --namespace monitoring --create-namespace \
  -f monitoring/kube-prometheus-stack-values.yaml --wait --timeout 10m

# 2. Déclarer la cible de scraping
kubectl apply -f monitoring/servicemonitor.yaml

# 3. Importer le dashboard dans Grafana
kubectl -n monitoring create configmap agile-api-dashboard --from-file=monitoring/grafana-dashboard.json
kubectl -n monitoring label configmap agile-api-dashboard grafana_dashboard=1
```

Accès aux interfaces :

```bash
# Prometheus : http://localhost:19090 (Status > Targets : la cible agile-api doit être "up")
kubectl -n monitoring port-forward svc/monitoring-kube-prometheus-prometheus 19090:9090

# Grafana : http://localhost:13000, utilisateur admin
kubectl -n monitoring port-forward svc/monitoring-grafana 13000:80
# mot de passe admin
kubectl -n monitoring get secret monitoring-grafana -o jsonpath="{.data.admin-password}" | base64 -d
```

Dashboard « Agile Project API » pendant un trafic de test (lectures, créations de stories, appels en erreur volontaires : `500` sur un sprint inexistant, `503` sur la génération sans clé) :

![Dashboard Grafana](docs/screenshots/grafana-dashboard.png)

## Tests

### API

```bash
./mvnw test      # tests
./mvnw verify    # tests + rapport de couverture JaCoCo (target/site/jacoco/index.html)
```

Docker doit être démarré : les tests d'intégration lancent une base MySQL 8.0 jetable avec Testcontainers (`AbstractMySqlIntegrationTest`), dont le schéma est créé par les migrations Flyway. Aucune base locale n'est nécessaire. Les tests n'appellent jamais l'API de LLM réelle.

| Type | Classes | Ce qui est vérifié |
|------|---------|--------------------|
| Unitaires | `JwtUtilTest`, `UserStoryServiceTest`, `MoscowStrategiesTest`, `StatusHistoryObserverTest`, `BurndownCalculatorTest` | démarrage refusé sans clé JWT valide, règles du service avec des mocks, stratégies MoSCoW, enregistrement de l'historique, calcul du burndown à dates fixes (résultat vérifié à la main) |
| Intégration services | `UserStoryServiceIntegrationTest`, `TaskServiceIntegrationTest`, `UserServiceIntegrationTest` | services sur MySQL : persistance, règles métier, chiffrement du mot de passe, erreurs « introuvable » |
| Migration et déploiement | `UsernameUniqueMigrationTest`, `DeploymentSecretsTest` | V4 sur une base contenant des doublons ; clés lues dans le Secret Kubernetes et exigées par Docker Compose, aucune valeur réelle dans les modèles |
| Intégration contrôleurs | `AuthControllerIntegrationTest`, `JwtFilterIntegrationTest`, `NotFoundIntegrationTest`, `UserControllerIntegrationTest`, `UserStoryControllerIntegrationTest`, `TaskControllerIntegrationTest`, `BurndownIntegrationTest`, `OpenApiDocIntegrationTest` | requêtes HTTP avec un vrai JWT : inscription et login, droits par rôle, codes HTTP (400, 401, 403, 404, 409), absence du mot de passe dans les réponses, validation des story points, historique des statuts et burndown avec une horloge fixe, contrat `/v3/api-docs` utilisé par le frontend |
| Génération de stories | `UserStoryGenerationServiceTest`, `RuleBasedUserStoryGeneratorTest`, `AnthropicUserStoryGeneratorTest`, `UserStoryGenerationControllerIntegrationTest` | validation, mode de secours, requête envoyée et lecture de la réponse (faux serveur HTTP local), refus, réponse tronquée, erreur d'API, droits et codes HTTP, rien d'enregistré |

Dernière exécution (`./mvnw verify`) : 99 tests, 0 échec ; couverture JaCoCo de 73,6 % des lignes (694/943) et 80,4 % des branches (111/138).

### Interface web

```bash
cd frontend
npm run lint && npm run typecheck && npm test   # ESLint, typage, Vitest
npm run test:e2e                                # Playwright, API démarrée sur API_URL
```

- **Vitest** : 111 tests, dont 87 tests de logique (session, relais vers l'API, backlog, sprint, tableau de bord, validation) et 24 tests de composants avec React Testing Library.
- **Playwright** : 11 parcours de bout en bout sur la vraie API (connexion, création d'une story, déplacement d'une carte à la souris et au clavier) et des vérifications d'accessibilité (axe-core en thème clair et sombre, largeur de 375 px, clavier).

Le détail est dans [frontend/README.md](frontend/README.md#tests).

### Intégration continue

Le workflow `.github/workflows/ci.yml` contient cinq jobs :

| Job | Déclenchement | Rôle |
|-----|---------------|------|
| `tests` | push sur `master`, tag `v*`, pull request, lancement manuel | `mvn -B verify` avec cache Maven ; publie le rapport JaCoCo en artefact (`rapport-jacoco`) et le taux de couverture des lignes dans le résumé du run |
| `frontend` | comme `tests` | dans `frontend/`, avec cache npm : `npm ci`, `npm run lint`, `npm run typecheck` (`next typegen` puis `tsc --noEmit`), `npm test` (Vitest), `npm run build` |
| `image-frontend` | après `frontend` | construit l'image du frontend ; hors pull request, la pousse sur `ghcr.io/mariemektiri/agile-frontend:<sha du commit>` |
| `image` | après `tests` | construit l'image Docker ; hors pull request, la pousse sur `ghcr.io/mariemektiri/agile-project:<sha du commit>` |
| `deploy` | lancement manuel (`workflow_dispatch`) ou tag `v*` | crée un cluster kind éphémère dans le runner, y déploie `k8s/` avec les images du commit, attend que MySQL, l'API et le frontend soient prêts, puis appelle `/actuator/health` et `/login` |

Les jobs `frontend` et `image-frontend` n'ont pas encore tourné sur GitHub. Ce qui a été vérifié en local :

- le workflow passe `actionlint`, shellcheck compris ;
- les étapes du job `frontend` passent dans un conteneur `node:22` vierge, sans `node_modules` ni `.env.local` ;
- l'image du frontend se construit.

Le job `deploy` vérifie que le déploiement Kubernetes fonctionne ; il ne déploie pas sur un cluster permanent. Les mots de passe et la clé JWT du Secret y sont générés aléatoirement à chaque exécution.

Run du workflow sur `master` après le merge de la pull request #3 (le job `deploy` est ignoré sur un simple push, comme prévu) :

![Pipeline GitHub Actions](docs/screenshots/github-actions.png)

## Captures d'écran

Prises avec Playwright dans Chrome (fenêtre de 1440 × 900, ou 375 × 812 pour la version mobile), sur l'application lancée avec Docker Compose et les [données de démonstration](#données-de-démonstration). Le script [frontend/scripts/captures.mjs](frontend/scripts/captures.mjs) les régénère.

### Connexion

![Page de connexion](docs/screenshots/connexion.png)

### Détail d'un projet

Les 3 epics du projet avec leurs user stories (statut, MoSCoW, priorité), puis les stories sans epic.

![Détail du projet](docs/screenshots/projet-detail.png)

### Création d'une user story

Le titre est obligatoire : l'erreur s'affiche sous le champ, sans appel à l'API.

![Formulaire de création d'une user story](docs/screenshots/nouvelle-story.png)

### Backlog

Vue de la Product Owner : 16 stories dans l'ordre du backlog, avec statut, epic et priorité MoSCoW.

![Backlog du projet](docs/screenshots/backlog.png)

### Tableau du sprint

Vue d'une développeuse : les 13 tâches du sprint 3, dont 8 terminées.

![Tableau du sprint en cours](docs/screenshots/tableau-sprint.png)

### Sprint vu par le Scrum Master

Tableau en lecture seule (l'API réserve le changement de statut des tâches aux développeurs), bouton « Nouveau sprint », et affectation des stories du projet au sprint.

![Page du sprint vue par le Scrum Master](docs/screenshots/sprint-scrum-master.png)

### Tableau de bord

Vue du Scrum Master : le sprint 3 compte 6 stories, dont 3 terminées ; il reste 12 story points sur 26.

![Tableau de bord](docs/screenshots/tableau-de-bord.png)

### Burndown et ses données

Le tableau « Voir les données » reprend les valeurs renvoyées par `GET /api/sprints/{id}/burndown` ; les jours à venir n'ont pas encore de restant réel.

![Burndown avec le tableau des données](docs/screenshots/burndown-donnees.png)

### Version mobile

Sur un écran de 375 px, la barre latérale devient un bandeau et les colonnes s'empilent.

<p>
  <img src="docs/screenshots/mobile-sprint.png" alt="Tableau du sprint sur mobile" width="300">
  &nbsp;
  <img src="docs/screenshots/mobile-tableau-de-bord.png" alt="Tableau de bord sur mobile" width="300">
</p>

## Limites connues

- `storyPoints` ne se renseigne qu'à la création d'une story : aucun endpoint ne permet encore de le modifier.
- Le burndown ne connaît pas la date d'affectation d'une story au sprint (voir [Données antérieures à l'historique](#données-antérieures-à-lhistorique)).
