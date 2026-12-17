# Live demo deployment

| Part | Host | Region |
|------|------|--------|
| Web interface (Next.js) | Vercel | - |
| API (Spring Boot) | Google Cloud Run | Belgium (`europe-west1`) |
| Database | TiDB Cloud Starter (MySQL-compatible) | Frankfurt |

The browser only talks to Vercel. The Next.js server calls the API (`frontend/src/lib/backend-proxy.ts`), so the API needs no CORS configuration and sends no CORS headers.

## Environment variables

Secrets exist only in the hosts' settings, never in the repository.

### API (Cloud Run)

| Variable | Required | Secret | Value |
|----------|----------|--------|-------|
| `SPRING_PROFILES_ACTIVE` | yes | no | `prod`: enables `application-prod.properties` |
| `DB_URL` | yes | no | `jdbc:mysql://<host>:4000/agile_db?createDatabaseIfNotExist=true&sslMode=VERIFY_IDENTITY` (TiDB requires TLS; `VERIFY_IDENTITY` also checks the server's certificate) |
| `DB_USERNAME` | yes | yes | TiDB user, with its prefix: `<prefix>.root` |
| `DB_PASSWORD` | yes | yes | TiDB password |
| `JWT_SECRET` | yes | yes | signs the login tokens, at least 32 characters: `openssl rand -base64 48`. Use a value that exists nowhere else |
| `JAVA_TOOL_OPTIONS` | no | no | `-XX:MaxRAMPercentage=60 -XX:+UseSerialGC -XX:TieredStopAtLevel=1`: faster startup and less memory on a small instance |
| `DEMO_MODE` | yes | no | `true`: demo accounts, fictional data, nightly reset. **Only on an empty database** (see below) |
| `TZ` | no | no | `Europe/Paris`: the burndown changes day at midnight in France instead of UTC, and the demo reset follows French time |
| `ANTHROPIC_API_KEY` | no | yes | not set: no paid AI call is possible |
| `PORT` | - | no | set by Cloud Run, do not define it |

### Web interface (Vercel)

| Variable | Required | Secret | Value |
|----------|----------|--------|-------|
| `API_URL` | yes | no | Cloud Run URL, without a trailing slash. Read on the server only |
| `DEMO_MODE` | yes | no | `true`: shows the demo accounts on the login page |
| `COOKIE_SECURE` | no | no | leave it unset: the session cookie is `Secure` by default in production |

## What the `prod` profile changes

- Without `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` or `JWT_SECRET`, the API does not start: there is no default value.
- Only `/actuator/health` is public, without details. Metrics are not exposed.
- Swagger UI is read-only: it shows the API but cannot send requests.
- The H2 console and SQL logs are disabled.
- Database connections are few (5 at most) and renewed every 5 minutes, because TiDB closes long-lived ones.

## Demo mode (`DEMO_MODE=true`)

- Creates three accounts (Product Owner, Scrum Master, Developer), one project, 3 epics, 16 stories and 3 sprints, the last one in progress. The content is in `src/main/resources/demo/demo-data.json`; its dates follow the current day.
- Every night from 3 a.m., the whole database is deleted and recreated. The API checks at startup, before it accepts requests, then every 5 minutes. If it was asleep at 3 a.m., the reset happens when it wakes up, so no external scheduler is needed.
- Safety lock: the API refuses to start in demo mode on a database that already contains data it did not create itself.
- Sign-up, any change to an account and every deletion are refused (403 `DEMO_MODE`). The API has no password change.
- The demo password is public on purpose. Visitors share the same data until the next reset.

## Cold starts

Cloud Run stops the API when nobody uses it. The next visit restarts it. To keep the wait short, the Docker image contains an archive of preloaded Java classes (CDS). The login page wakes the API up as soon as it opens, and explains the wait.
