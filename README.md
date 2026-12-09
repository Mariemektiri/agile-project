# Agile Project API

[![CI](https://github.com/Mariemektiri/agile-project/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/Mariemektiri/agile-project/actions/workflows/ci.yml)

API REST de gestion de projets Agile (Scrum) : epics, user stories, product backlog, sprint backlog, sprints et tâches, avec authentification JWT et contrôle d'accès par rôles.

## Technologies

- Java 17, Spring Boot, Spring Data JPA, Spring Security
- MySQL (Testcontainers pour les tests d'intégration)
- JWT (jjwt), documentation OpenAPI / Swagger
- JUnit 5, Mockito et Testcontainers
- Docker, Docker Compose, GitHub Actions
- Kubernetes (minikube), Helm, Prometheus, Grafana, Micrometer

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

## Déploiement Kubernetes

Les manifestes sont dans `k8s/` :

| Fichier | Contenu |
|---------|---------|
| `namespace.yaml` | namespace `agile-project` |
| `configmap.yaml` | nom de la base et URL JDBC |
| `secret.example.yaml` | modèle du Secret (mots de passe MySQL) ; le vrai `secret.yaml` n'est pas versionné |
| `mysql-statefulset.yaml` | StatefulSet MySQL 8.0 avec volume persistant de 1 Gi et Service headless `mysql` |
| `api-deployment.yaml` | Deployment de l'API : initContainer qui attend MySQL, sondes readiness et liveness sur `/actuator/health`, requests et limits de ressources |
| `api-service.yaml` | Service `agile-api` : port `80` (API) et `8081` (Actuator) |
| `ingress.yaml` | Ingress nginx sur l'hôte `agile.local` vers le port `80` du Service |
| `kustomization.yaml` | liste des manifestes appliqués par `kubectl apply -k k8s` (sans le Secret) |

### Installation sur minikube

Prérequis : Docker, `kubectl` et `minikube`.

```bash
# 1. Démarrer le cluster et activer l'Ingress
minikube start --driver=docker --cpus=4 --memory=6144
minikube addons enable ingress

# 2. Construire l'image et la charger dans minikube
docker build -t agile-project:1.0 .
minikube image load agile-project:1.0

# 3. Créer le Secret : copier le modèle puis remplacer les valeurs "a-remplacer"
cp k8s/secret.example.yaml k8s/secret.yaml

# 4. Déployer
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -k k8s

# 5. Attendre que MySQL puis l'API soient prêts
kubectl -n agile-project rollout status statefulset/mysql --timeout=300s
kubectl -n agile-project rollout status deployment/agile-api --timeout=400s
kubectl -n agile-project get pods
```

### Vérifier que l'API répond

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

Swagger est alors disponible sur `http://localhost:18080/swagger-ui/index.html`.

## Santé et métriques

Les endpoints Actuator sont servis sur un port dédié, `8081` (variable `MANAGEMENT_PORT`), distinct du port de l'API (`8080`) :

| Endpoint | Contenu |
|----------|---------|
| `GET :8081/actuator/health` | état de l'application et de la base (utilisé par les sondes Kubernetes) |
| `GET :8081/actuator/prometheus` | métriques Micrometer au format Prometheus (requêtes HTTP avec histogramme de latence, mémoire JVM, pool de connexions HikariCP…) |

En Kubernetes, ce port est exposé par le Service `agile-api` (port `management`) mais n'est pas routé par l'Ingress.

## Monitoring (Prometheus et Grafana)

Le dossier `monitoring/` contient :

| Fichier | Contenu |
|---------|---------|
| `kube-prometheus-stack-values.yaml` | valeurs Helm : Prometheus lit tous les ServiceMonitor du cluster, Grafana charge les dashboards des ConfigMap portant le label `grafana_dashboard=1` |
| `servicemonitor.yaml` | fait scraper `/actuator/prometheus` (port `management`) toutes les 15 s |
| `grafana-dashboard.json` | dashboard « Agile Project API » : requêtes par seconde, latence (p95 et moyenne), erreurs 5xx par seconde, mémoire JVM |

Installation, après le déploiement de l'API ci-dessus (prérequis : `helm`) :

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

Le dashboard se trouve dans Grafana sous le nom « Agile Project API ».

## Tests

```bash
./mvnw test
```

Docker doit être démarré : les tests d'intégration lancent une base MySQL 8.0 jetable avec Testcontainers (`AbstractMySqlIntegrationTest`). Aucune base locale n'est nécessaire.

| Type | Classes | Ce qui est vérifié |
|------|---------|--------------------|
| Unitaires | `UserStoryServiceTest`, `MoscowStrategiesTest` | règles du service avec des mocks, stratégies MoSCoW |
| Intégration services | `UserStoryServiceIntegrationTest`, `TaskServiceIntegrationTest`, `UserServiceIntegrationTest` | services sur MySQL : persistance, règles métier (DONE sans tâche, affectation réservée aux DEV), chiffrement du mot de passe, erreurs « introuvable » |
| Intégration contrôleurs | `AuthControllerIntegrationTest`, `UserStoryControllerIntegrationTest`, `TaskControllerIntegrationTest` | requêtes HTTP avec un vrai JWT : inscription et login, droits par rôle, codes HTTP (400, 401, 403, 404), absence du mot de passe dans les réponses |

La couverture est mesurée par JaCoCo pendant `./mvnw verify` ; le rapport HTML est généré dans `target/site/jacoco/index.html`.

## Intégration continue

Le workflow `.github/workflows/ci.yml` contient trois jobs :

| Job | Déclenchement | Rôle |
|-----|---------------|------|
| `tests` | push sur `master`, tag `v*`, pull request, lancement manuel | `mvn -B verify` avec cache Maven ; publie le rapport JaCoCo en artefact (`rapport-jacoco`) et le taux de couverture des lignes dans le résumé du run |
| `image` | après `tests` | construit l'image Docker ; hors pull request, la pousse sur `ghcr.io/mariemektiri/agile-project:<sha du commit>` |
| `deploy` | lancement manuel (`workflow_dispatch`) ou tag `v*` | crée un cluster kind éphémère dans le runner, y déploie `k8s/` avec l'image du commit, attend que MySQL et l'API soient prêts puis appelle `/actuator/health` |

Le job `deploy` vérifie que le déploiement Kubernetes fonctionne ; il ne déploie pas sur un cluster permanent. Les mots de passe du Secret y sont générés aléatoirement à chaque exécution.
