# Agile Project

[![CI](https://github.com/Mariemektiri/agile-project/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/Mariemektiri/agile-project/actions/workflows/ci.yml)

An Agile (Scrum) project management application: a Spring Boot REST API and a Next.js web interface. It covers the product backlog, epics, user stories, sprints and tasks, with JWT authentication and role-based permissions. It runs with Docker Compose or on Kubernetes, and exposes Prometheus metrics displayed in Grafana.

The web interface is in French.

![Sprint dashboard](docs/screenshots/tableau-de-bord.png)

## Contents

- [Overview](#overview)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Installation](#installation)
- [Tests](#tests)
- [Screenshots](#screenshots)
- [Known limitations](#known-limitations)

## Overview

A Scrum team tracks its work here, from the product backlog to the sprint burndown. Each member logs in with a role, which determines what they can see and change, in the API as well as in the interface.

### Roles

| Role | Description |
|------|-------------|
| `PO` | Product Owner: creates the product backlog, epics and user stories |
| `SCRUM_MASTER` | Manages sprints, users and task assignment |
| `DEV` | Developer: creates tasks and updates their status |

### Business rules

- A user story cannot move to `DONE`, or be created as `DONE`, if it has no tasks (`400` response).
- `storyPoints` is optional; if provided, it must be a strictly positive integer (`400` `VALIDATION_ERROR` response).
- A task is created unassigned; the Scrum Master then assigns it, only to a user with the `DEV` role (`400` response otherwise).
- Passwords are hashed (BCrypt) and never appear in responses.
- Usernames are unique, ignoring case (`409` `USERNAME_ALREADY_TAKEN` response).
- Without a token, or with an expired or invalid one, the API answers `401`; with an insufficient role, `403`.

## Features

### Web interface

- **Login**: the JWT returned by the API is kept in an httpOnly cookie, which the browser's JavaScript cannot read. Pages are protected and each role lands on its own page: projects for the PO and the Scrum Master, the current sprint for developers.
- **Projects**: list and create projects (product backlogs), epics and user stories.
- **Story suggestions**: the Product Owner describes a need in plain text and gets draft user stories, from an AI model or from simple rules. Each draft can be edited and is saved only when the Product Owner adds it to the project.
- **Backlog**: search, filters by status, MoSCoW priority and epic, and sorting. Stories are reordered by drag and drop, with the mouse or the keyboard, and their MoSCoW priority can be changed from the list.
- **Current sprint**: a three-column board ("À faire", "En cours", "Terminé": to do, in progress, done). Cards move by drag and drop or with keyboard-accessible buttons, and the progress bar shows the share of completed tasks and the time elapsed. The Scrum Master creates sprints and assigns stories to them.
- **Dashboard**: sprint stories by status, velocity per sprint (number of completed stories) and a burndown computed by the API. Each chart has a "Voir les données" (view data) table.
- **Accessibility and responsive design**: labels on every field, contrast checked with axe-core, keyboard navigation, layout adapted to 375 px screens.

Pages, permissions and technical choices are detailed in [frontend/README.md](frontend/README.md) (in French).

### REST API

| Resource | Path |
|----------|------|
| Authentication | `POST /api/auth/register`, `POST /api/auth/login` (returns the JWT) |
| Users | `/api/users` |
| Epics | `/api/epics` |
| Product backlogs | `/api/product-backlogs` |
| Sprint backlogs | `/api/sprint-backlogs` |
| Sprints | `/api/sprints` (including `GET /{id}/burndown`, open to all authenticated roles) |
| User stories | `/api/user-stories` (including `PUT /{id}/status`, `/priority`, `/moscow`, `/assign-to-sprint`, and `POST /generate`) |
| Tasks | `/api/tasks` (including `PUT /{taskId}/assign/{devId}` and `/{id}/status`) |

All calls except registration and login require the `Authorization: Bearer <jwt>` header. Interactive documentation is served by Swagger UI at `/swagger-ui/index.html`. A copy of the OpenAPI specification is versioned in [docs/openapi.json](docs/openapi.json); it can be imported into Postman or Insomnia:

![Swagger UI](docs/screenshots/swagger-ui.png)

### Status history and burndown

#### History

Every status change of a user story is recorded in `status_history`: story, old status, new status, date and name of the authenticated user. Creating a story with a status is recorded too, with an empty old status. An unchanged status or a rejected change (for example `DONE` without tasks) does not create a row. The record is written in the same transaction as the status change. Dates use the server's time zone.

#### Burndown

`GET /api/sprints/{id}/burndown` returns, for each day of the sprint (start and end included):

- `remaining`: the actual work remaining at the end of the day, i.e. the sum of the sprint's stories that are not `DONE` at that point according to the history; empty for a future day;
- `ideal`: the ideal line, which goes down linearly from the total on the first day to 0 on the last day (rounded to 2 decimals).

The unit (`unit`) is `STORY_POINTS` if at least one story in the sprint has `storyPoints`; a story without an estimate then counts as 1. Otherwise the unit is `STORIES` (number of stories).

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

This example is the reference scenario of the tests (`BurndownCalculatorTest`, `BurndownIntegrationTest`), computed by hand in the comment of the test class.

Error responses: `404` if the sprint does not exist, `400` if the sprint has no dates or ends before it starts, `401` without a token.

#### Data older than the history

Changes made before migration V2 have no date. The computation handles them as follows:

- a `DONE` story **without any history** has an unknown completion date. It is excluded from the total and from the remaining work, and its identifier is listed in `excludedStoryIds`;
- an unfinished story without history counts as remaining on every day;
- for a story that has a history, the status before its first recorded change is the old status of that change.

There is no history of sprint assignments. The burndown uses the stories assigned to the sprint at the time of the call, as if they had been there since the first day.

### User story generation

`POST /api/user-stories/generate` (`PO` role) suggests user stories from a free-form description:

```bash
curl -X POST http://localhost:8080/api/user-stories/generate \
  -H "Authorization: Bearer <jwt>" -H "Content-Type: application/json" \
  -d '{"description":"Members must be able to export the backlog as CSV."}'
```

Response: `source` (`LLM` or `FALLBACK`), `generator` (model or generator used), `reviewRequired` (always `true`), `notice` and `stories` (`title`, `description`, `acceptanceCriteria`).

> **Limitation: the suggestions must be reviewed by the Product Owner.** They are produced automatically and may be incomplete, inaccurate or off topic. The endpoint saves nothing: the Product Owner reviews and corrects them, then creates the selected stories with `POST /api/user-stories`.

Configuration, through environment variables only (no key in the repository):

| Variable | Default | Purpose |
|----------|---------|---------|
| `ANTHROPIC_API_KEY` | (empty) | key for Anthropic's Messages API; without a key, generation is unavailable |
| `STORY_GENERATION_MODEL` | `claude-opus-5-5` (`claude-haiku-5-5` with the `prod` profile) | model used |
| `ANTHROPIC_BASE_URL` | `https://api.anthropic.com` | API URL |
| `STORY_GENERATION_DAILY_LIMIT_PER_USER` | `3` | LLM calls per user per day |
| `STORY_GENERATION_DAILY_LIMIT_TOTAL` | `30` | LLM calls per day, all users together |
| `STORY_GENERATION_TIMEOUT_SECONDS` | `120` (`40` with the `prod` profile) | maximum duration of a call |
| `STORY_GENERATION_MAX_DESCRIPTION_LENGTH` | `4000` | maximum length of the description (beyond it: `400`) |
| `STORY_GENERATION_FALLBACK_ENABLED` | `false` (`true` with the `prod` profile) | enables fallback mode |

| Situation | Response |
|-----------|----------|
| empty or overlong description | `400` |
| role other than `PO` | `403` |
| successful generation | `200`, `source: "LLM"`, at most 10 stories |
| missing key, API error, model refusal or truncated response, with fallback mode disabled | `503`, `error: "GENERATION_UNAVAILABLE"` |
| daily limit reached, with fallback mode disabled | `429`, `error: "GENERATION_QUOTA_EXCEEDED"` |
| same cases, with fallback mode enabled | `200`, `source: "FALLBACK"` |

**Daily limit.** Each LLM call is reserved in the database (`generation_usage` table) before it is sent, so the limit holds across restarts and simultaneous requests. A call that fails still counts, because it may have been billed, and the SDK's automatic retries are disabled for the same reason. Fallback mode is free and has no limit.

**Fallback mode** (disabled by default) does not use an LLM: it splits the description into sentences and turns each one into a draft in French, "En tant qu'utilisateur, je veux …" ("As a user, I want …"), with "À définir par le Product Owner" ("To be defined by the Product Owner") as acceptance criteria. It only rephrases the text provided, so it needs even more review.

With Docker Compose, the `ANTHROPIC_API_KEY` and `STORY_GENERATION_FALLBACK_ENABLED` variables of the host (or of the `.env` file) are passed to the container. On Kubernetes, `ANTHROPIC_API_KEY` is read from the `agile-secrets` Secret; if it is missing, the API still starts and generation answers `503`.

Example with fallback mode:

```bash
STORY_GENERATION_FALLBACK_ENABLED=true docker compose up --build
```

## Tech stack

| Area | Tools |
|------|-------|
| API | Java 17, Spring Boot 4.0.1 (Web MVC, Data JPA, Security, Validation, Actuator) |
| Web interface | Next.js 16.5 (App Router), React 19.3, TypeScript 5, Tailwind CSS 4.3, Recharts 3, dnd-kit, React Hook Form and zod, typed openapi-fetch client |
| Database | MySQL 8.0, Flyway migrations |
| Security | JWT (jjwt 0.13.0), BCrypt |
| API documentation | springdoc-openapi 3.0.3 (Swagger UI) |
| Story generation | Anthropic's official Java SDK 3.16.0 |
| Observability | Micrometer, Prometheus, Grafana (`kube-prometheus-stack` Helm chart) |
| Tests | API: JUnit 5, Mockito, Testcontainers 2.0.3, JaCoCo 0.8.14; interface: Vitest 5, React Testing Library, Playwright 1.65, axe-core |
| Containers and deployment | Docker, Docker Compose, Kubernetes (minikube), Kustomize, Helm |
| CI/CD | GitHub Actions, GitHub Container Registry (ghcr.io) |

### Architecture

```mermaid
flowchart LR
    browser([Browser]) --> ingfront[nginx Ingress<br/>app.agile.local]
    client([HTTP client]) --> ingress[nginx Ingress<br/>agile.local]
    subgraph cluster[Kubernetes cluster]
        ingfront --> front[agile-frontend pod<br/>Next.js]
        front -- API_URL --> svc
        ingress --> svc[agile-api Service<br/>port 80]
        svc --> api
        subgraph api[agile-api pod - Spring Boot]
            direction TB
            sec[JWT filter<br/>Spring Security] --> ctrl[REST controllers]
            ctrl --> srv[Services]
            srv --> repo[JPA repositories]
        end
        repo --> mysql[(MySQL 8.0<br/>StatefulSet + 1 Gi volume)]
        prom[Prometheus] -- scrape :8081/actuator/prometheus --> api
        graf[Grafana] --> prom
    end
    srv -. optional .-> llm[LLM API<br/>story generation]
    gha[GitHub Actions] -- one image per commit --> ghcr[(ghcr.io)]
```

The browser only talks to the frontend: the Next.js server calls the API with the session's JWT, kept in an httpOnly cookie.

The API follows a layered architecture: `controller` → `service` → `repository`, with DTOs for some exchanges and centralised error handling (`GlobalExceptionHandler`). The Actuator endpoints (health, metrics) are served on a dedicated port, `8081`, which the Ingress does not route.

Two design patterns are used:

- **Strategy** (`strategy/moscow`): MoSCoW prioritisation (MUST, SHOULD, COULD, WONT) is applied by a dedicated strategy for each level.
- **Observer** (`event` and `observer`): an event is published on every status change of a user story, and observers react to it. `StatusHistoryObserver` records the change in the `status_history` table.

## Installation

### With Docker Compose

```bash
cp .env.example .env      # once only, then fill in JWT_SECRET (openssl rand -base64 48)
docker compose up --build
```

`JWT_SECRET` signs the login tokens. It is required: without it, Docker Compose stops with an explicit message. The `.env` file is not versioned.

Three services start:

- `db`: MySQL 8.0;
- `app`: the API;
- `frontend`: the Next.js interface, built from `frontend/Dockerfile`.

The interface is at `http://localhost:3000`. It calls the API over the compose network (`API_URL=http://app:8080`). The API listens on `http://localhost:8080` and Actuator on `http://localhost:8081`. The MySQL password is set with `DB_PASSWORD` (default: `changeme`):

```bash
DB_PASSWORD=myPassword docker compose up --build
```

Checked with an empty database: MySQL is healthy, `/actuator/health` answers `200`, the frontend is healthy (its probe reads `/login`), and the 11 Playwright journeys pass against this stack. On the test machine, ports 3306 and 8080 were already taken, so the check remapped the host ports with an override file.

### Demo data

The [scripts/donnees-demo.mjs](scripts/donnees-demo.mjs) script fills an empty database with **fictional** data: a team of four invented people, a meeting room booking project ("Réservation de salles de réunion"), 3 epics, 16 user stories and 3 sprints (two finished, one in progress). The screenshots in this README were taken with this data.

```bash
docker compose up -d --build
node scripts/donnees-demo.mjs      # Node 22; API expected at http://localhost:8080 (DEMO_API variable)
```

Everything is created through the API, with the real roles and the real business rules. Only one step goes through the database: the API dates every status change with the current time, which would give a one-day burndown. The script therefore moves the dates of the status history (`status_history`) onto the sprint days in SQL, through `docker compose exec db`.

| Account | Role |
|---------|------|
| `camille.po` | Product Owner |
| `julien.sm` | Scrum Master |
| `sarah.dev` | Developer |
| `karim.dev` | Developer |

Shared password: `Demo#2026`. Sprint dates are computed from the day the script is run. To start again from scratch: `docker compose down -v`.

### Running locally

A MySQL server is required. The connection is configured with environment variables:

| Variable | Default value |
|----------|---------------|
| `DB_URL` | `jdbc:mysql://localhost:3306/agile_db?createDatabaseIfNotExist=true` |
| `DB_USERNAME` | `root` |
| `DB_PASSWORD` | (empty) |
| `JWT_SECRET` | none: required, at least 32 characters, otherwise the API refuses to start |
| `MANAGEMENT_PORT` | `8081` |

```bash
export JWT_SECRET="$(openssl rand -base64 48)"
./mvnw spring-boot:run
```

For the interface, in another terminal:

```bash
cd frontend
cp .env.example .env.local   # API_URL=http://localhost:8080 if the API runs locally
npm install
npm run dev                  # http://localhost:3000
```

### Database schema

The schema is created by the Flyway migrations in `src/main/resources/db/migration`, applied at startup. Hibernate only checks that the entities match it (`ddl-auto=validate`).

| Version | Content |
|---------|---------|
| V1 | initial schema, identical to the one Hibernate used to create |
| V2 | `status_history` table |
| V3 | `story_points` column on `user_story` |
| V4 | unique username (`uk_user_username`); existing duplicates are renamed to `<name>-doublon-<id>`, and the oldest account keeps its name |
| V5 | `demo_state` table: date of the last demo data reset, unused outside [demo mode](docs/deployment.md) |
| V6 | `generation_usage` table: number of LLM calls per day |
| V7 | longer `user_story` texts: 1,000 characters for the description, 2,000 for the acceptance criteria |

An existing database created before Flyway is marked as V1 on the first startup (`baseline-on-migrate`), then receives the following migrations. The upgrade to V3 was checked on a copy of the minikube cluster's database.

### First call

```bash
# Register, then log in (login returns the JWT)
curl -X POST http://localhost:8080/api/auth/register -H "Content-Type: application/json" \
  -d '{"username":"alice","email":"alice@example.com","password":"motdepasse","role":"PO"}'
curl -X POST http://localhost:8080/api/auth/login -H "Content-Type: application/json" \
  -d '{"username":"alice","password":"motdepasse"}'
```

### Kubernetes deployment

The manifests are in `k8s/`:

| File | Content |
|------|---------|
| `namespace.yaml` | `agile-project` namespace |
| `configmap.yaml` | database name, JDBC URL, and for the frontend `API_URL` (`http://agile-api`) and `COOKIE_SECURE` (`false`) |
| `secret.example.yaml` | template for the Secret (MySQL passwords, `JWT_SECRET`, and optional `ANTHROPIC_API_KEY`); the real `secret.yaml` is not versioned |
| `mysql-statefulset.yaml` | MySQL 8.0 StatefulSet with a 1 Gi persistent volume and a headless `mysql` Service |
| `api-deployment.yaml` | API Deployment: initContainer that waits for MySQL, readiness and liveness probes on `/actuator/health`, resource requests and limits |
| `api-service.yaml` | `agile-api` Service: ports `80` (API) and `8081` (Actuator) |
| `ingress.yaml` | nginx Ingress on host `agile.local`, to port `80` of the Service |
| `frontend-deployment.yaml` | frontend Deployment: `API_URL` and `COOKIE_SECURE` read from the ConfigMap, readiness and liveness probes on `/login`, resource requests and limits, runs as non-root (uid 1000) without privilege escalation |
| `frontend-service.yaml` | `agile-frontend` Service: port `80` to port `3000` of the container |
| `frontend-ingress.yaml` | nginx Ingress on host `app.agile.local`, to the frontend Service; the API Ingress is unchanged |
| `kustomization.yaml` | list of the manifests applied by `kubectl apply -k k8s` (without the Secret) |

#### Installing on minikube

Prerequisites: Docker, `kubectl` and `minikube`.

```bash
# 1. Start the cluster and enable the Ingress
minikube start --driver=docker --cpus=4 --memory=6144
minikube addons enable ingress

# 2. Build the images and load them into minikube
docker build -t agile-project:1.0 .
docker build -t agile-frontend:1.0 frontend
minikube image load agile-project:1.0
minikube image load agile-frontend:1.0

# 3. Create the Secret: copy the template, then replace the "a-remplacer" values
#    (JWT_SECRET: openssl rand -base64 48)
cp k8s/secret.example.yaml k8s/secret.yaml

# 4. Deploy
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -k k8s

# 5. Wait until MySQL, the API and the frontend are ready
kubectl -n agile-project rollout status statefulset/mysql --timeout=300s
kubectl -n agile-project rollout status deployment/agile-api --timeout=400s
kubectl -n agile-project rollout status deployment/agile-frontend --timeout=180s
kubectl -n agile-project get pods
```

To deploy a new version of the image:

```bash
docker build -t agile-project:1.0 .
minikube image load --overwrite=true agile-project:1.0
kubectl -n agile-project rollout restart deployment/agile-api
```

The same applies to the frontend, with `agile-frontend:1.0` and `deployment/agile-frontend`.

![kubectl get pods](docs/screenshots/kubectl-get-pods.png)

#### Checking that the API responds

Through the Ingress, from the minikube node:

```bash
minikube ssh "curl -s -H 'Host: agile.local' -H 'Content-Type: application/json' -d '{\"username\":\"demo\",\"email\":\"demo@example.com\",\"password\":\"demo1234\",\"role\":\"PO\"}' http://localhost/api/auth/register"
```

From the host, with a port-forward:

```bash
kubectl -n agile-project port-forward svc/agile-api 18080:80 18081:8081
# in another terminal
curl http://localhost:18081/actuator/health
```

Swagger UI is then available at `http://localhost:18080/swagger-ui/index.html`.

#### Opening the interface

The frontend is served by the Ingress on host `app.agile.local`. With the Docker driver, from the host, use a port-forward of the nginx controller and add `127.0.0.1 app.agile.local` to the hosts file:

```bash
kubectl -n ingress-nginx port-forward svc/ingress-nginx-controller 18088:80
# then open http://app.agile.local:18088
```

The Ingress serves the interface over plain HTTP, on a host other than `localhost`. Browsers reject a `Secure` cookie there, which is why the ConfigMap sets `COOKIE_SECURE` to `false`. This behaviour was checked: with `COOKIE_SECURE=true`, logging in leads back to `/login`. With an HTTPS Ingress, set it back to `true`.

Checked on minikube: the pod is ready, and the 11 Playwright journeys pass through the Ingress (`E2E_BASE_URL=http://app.agile.local:18088`). Chrome resolved `app.agile.local` to 127.0.0.1 with the `--host-resolver-rules` option, without changing the hosts file.

### Monitoring

#### Health and metrics

| Endpoint (port `8081`) | Content |
|------------------------|---------|
| `GET /actuator/health` | state of the application and the database (used by the Kubernetes probes) |
| `GET /actuator/prometheus` | Micrometer metrics in Prometheus format: HTTP requests with a latency histogram, JVM memory, HikariCP connection pool, etc. |

#### Prometheus and Grafana

The `monitoring/` folder contains:

| File | Content |
|------|---------|
| `kube-prometheus-stack-values.yaml` | Helm values: Prometheus reads every ServiceMonitor in the cluster, Grafana loads the dashboards from ConfigMaps labelled `grafana_dashboard=1` |
| `servicemonitor.yaml` | has `/actuator/prometheus` (`management` port) scraped every 15 s |
| `grafana-dashboard.json` | "Agile Project API" dashboard: requests per second, latency (p95 and average), 5xx errors per second, JVM memory |

Installation, after deploying the API (prerequisite: `helm`):

```bash
# 1. Install kube-prometheus-stack
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update prometheus-community
helm upgrade --install monitoring prometheus-community/kube-prometheus-stack \
  --namespace monitoring --create-namespace \
  -f monitoring/kube-prometheus-stack-values.yaml --wait --timeout 10m

# 2. Declare the scraping target
kubectl apply -f monitoring/servicemonitor.yaml

# 3. Import the dashboard into Grafana
kubectl -n monitoring create configmap agile-api-dashboard --from-file=monitoring/grafana-dashboard.json
kubectl -n monitoring label configmap agile-api-dashboard grafana_dashboard=1
```

Opening the interfaces:

```bash
# Prometheus: http://localhost:19090 (Status > Targets: the agile-api target must be "up")
kubectl -n monitoring port-forward svc/monitoring-kube-prometheus-prometheus 19090:9090

# Grafana: http://localhost:13000, user admin
kubectl -n monitoring port-forward svc/monitoring-grafana 13000:80
# admin password
kubectl -n monitoring get secret monitoring-grafana -o jsonpath="{.data.admin-password}" | base64 -d
```

"Agile Project API" dashboard during test traffic (reads, story creations, deliberate errors: `500` on a nonexistent sprint, which now answers `404`, and `503` on generation without a key):

![Grafana dashboard](docs/screenshots/grafana-dashboard.png)

## Tests

### API tests

```bash
./mvnw test      # tests
./mvnw verify    # tests + JaCoCo coverage report (target/site/jacoco/index.html)
```

Docker must be running: the integration tests start a disposable MySQL 8.0 database with Testcontainers (`AbstractMySqlIntegrationTest`), whose schema is created by the Flyway migrations. No local database is needed. The tests never call the real LLM API.

| Type | Classes | What is checked |
|------|---------|-----------------|
| Unit | `JwtUtilTest`, `UserStoryServiceTest`, `MoscowStrategiesTest`, `StatusHistoryObserverTest`, `BurndownCalculatorTest` | startup refused without a valid JWT key, service rules with mocks, MoSCoW strategies, history recording, burndown computation with fixed dates (result checked by hand) |
| Service integration | `UserStoryServiceIntegrationTest`, `TaskServiceIntegrationTest`, `UserServiceIntegrationTest` | services on MySQL: persistence, business rules, password hashing, "not found" errors |
| Migration and deployment | `UsernameUniqueMigrationTest`, `DeploymentSecretsTest` | V4 on a database containing duplicates; keys read from the Kubernetes Secret, `JWT_SECRET` required by Docker Compose, no real value in the templates |
| Controller integration | `AuthControllerIntegrationTest`, `JwtFilterIntegrationTest`, `NotFoundIntegrationTest`, `CreationIntegrationTest`, `UserControllerIntegrationTest`, `UserStoryControllerIntegrationTest`, `TaskControllerIntegrationTest`, `BurndownIntegrationTest`, `OpenApiDocIntegrationTest`, `ProductionProfileIntegrationTest` | HTTP requests with a real JWT: registration and login, role permissions, HTTP codes (400, 401, 403, 404, 409), no password in responses, creation never overwriting an existing item, story point validation, status history and burndown with a fixed clock, `/v3/api-docs` contract used by the frontend |
| Demo mode | `DemoModeIntegrationTest` | demo accounts and data, burndown of the current sprint, nightly reset with an adjustable clock, accounts and deletions protected, refusal of a database that already contains data |
| Story generation | `UserStoryGenerationServiceTest`, `RuleBasedUserStoryGeneratorTest`, `AnthropicUserStoryGeneratorTest`, `GenerationQuotaIntegrationTest`, `UserStoryGenerationControllerIntegrationTest` | validation, fallback mode, daily limits (including simultaneous requests), request sent and response parsing (fake local HTTP server), refusal, truncated response, API error, permissions and HTTP codes, nothing saved |

Last run (`./mvnw verify`): 130 tests, 0 failures; JaCoCo coverage of 81.2% of lines (902/1111) and 85.3% of branches (157/184).

### Web interface tests

```bash
cd frontend
npm run lint && npm run typecheck && npm test   # ESLint, type checking, Vitest
npm run test:e2e                                # Playwright, with the API running at API_URL
```

- **Vitest**: 127 tests, including 90 logic tests (session, relay to the API, backlog, sprint, dashboard, validation) and 37 component tests with React Testing Library.
- **Playwright**: 12 end-to-end tests on the real API: user journeys (login, creating a story, adding a suggestion, moving a card with the mouse and the keyboard) and accessibility checks (axe-core in light and dark themes, 375 px width, keyboard).

Details are in [frontend/README.md](frontend/README.md#tests) (in French).

### Continuous integration

The `.github/workflows/ci.yml` workflow has five jobs:

| Job | Trigger | Purpose |
|-----|---------|---------|
| `tests` | push to `master`, `v*` tag, pull request, manual run | `mvn -B verify` with a Maven cache; publishes the JaCoCo report as an artifact (`rapport-jacoco`) and the line coverage in the run summary |
| `frontend` | same as `tests` | in `frontend/`, with an npm cache: `npm ci`, `npm run lint`, `npm run typecheck` (`next typegen` then `tsc --noEmit`), `npm test` (Vitest), `npm run build` |
| `image-frontend` | after `frontend` | builds the frontend image; outside pull requests, pushes it to `ghcr.io/mariemektiri/agile-frontend:<commit sha>` |
| `image` | after `tests` | builds the Docker image; outside pull requests, pushes it to `ghcr.io/mariemektiri/agile-project:<commit sha>` |
| `deploy` | manual run (`workflow_dispatch`) or `v*` tag | creates a temporary kind cluster in the runner, deploys `k8s/` with the commit's images, waits until MySQL, the API and the frontend are ready, then calls `/actuator/health` and `/login` |

The `deploy` job checks that the Kubernetes deployment works; it does not deploy to a permanent cluster. The Secret's passwords and JWT key are generated randomly on each run.

Workflow run on `master` after merging pull request #3 (the `deploy` job is skipped on a simple push, as expected):

![GitHub Actions pipeline](docs/screenshots/github-actions.png)

## Screenshots

Taken with Playwright in Chrome (1440 × 900 window, or 375 × 812 for the mobile version), on the application started with Docker Compose and the [demo data](#demo-data). The [frontend/scripts/captures.mjs](frontend/scripts/captures.mjs) script regenerates them.

### Login

![Login page](docs/screenshots/connexion.png)

### Project details

The project's 3 epics with their user stories (status, MoSCoW, priority), then the stories without an epic.

![Project details](docs/screenshots/projet-detail.png)

### Creating a user story

The title is required: the error appears under the field, without calling the API.

![User story creation form](docs/screenshots/nouvelle-story.png)

### Project backlog

Product Owner's view: 16 stories in backlog order, with status, epic and MoSCoW priority.

![Project backlog](docs/screenshots/backlog.png)

### Sprint board

Developer's view: the 13 tasks of sprint 3, 8 of them done.

![Current sprint board](docs/screenshots/tableau-sprint.png)

### Sprint seen by the Scrum Master

Read-only board (the API only lets developers change task status), "Nouveau sprint" (new sprint) button, and assignment of the project's stories to the sprint.

![Sprint page seen by the Scrum Master](docs/screenshots/sprint-scrum-master.png)

### Dashboard

Scrum Master's view: sprint 3 has 6 stories, 3 of them done; 12 story points out of 26 remain.

![Dashboard](docs/screenshots/tableau-de-bord.png)

### Burndown and its data

The "Voir les données" (view data) table shows the values returned by `GET /api/sprints/{id}/burndown`; upcoming days have no actual remaining work yet.

![Burndown with its data table](docs/screenshots/burndown-donnees.png)

### Mobile version

On a 375 px screen, the sidebar becomes a banner and the columns stack.

<p>
  <img src="docs/screenshots/mobile-sprint.png" alt="Sprint board on mobile" width="300">
  &nbsp;
  <img src="docs/screenshots/mobile-tableau-de-bord.png" alt="Dashboard on mobile" width="300">
</p>

## Known limitations

- `storyPoints` can only be set when a story is created: no endpoint allows changing it yet.
- The burndown does not know when a story was assigned to the sprint (see [Data older than the history](#data-older-than-the-history)).
