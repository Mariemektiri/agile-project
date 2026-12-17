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
| `ANTHROPIC_API_KEY` | no | yes | not set: no paid AI call is possible (see below) |
| `STORY_GENERATION_DAILY_LIMIT_PER_USER` | no | no | `3` by default |
| `STORY_GENERATION_DAILY_LIMIT_TOTAL` | no | no | `30` by default |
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

## Story generation

By default there is no key: generation uses simple rules, for free. To turn the AI on, set `ANTHROPIC_API_KEY`; to turn it off, remove it. The `prod` profile selects `claude-haiku-5-5` and falls back to the rules when the AI fails or a daily limit is reached.

- **Limits:** 3 AI generations per user and 30 in total per day. They are stored in the database; neither a restart nor the demo reset clears them.
- **Shared demo account:** only a Product Owner can generate, and all visitors share `camille.po`. The demo therefore allows 3 AI generations per day for all visitors together, unless `STORY_GENERATION_DAILY_LIMIT_PER_USER` is raised.
- **Maximum cost:** a call produces at most 16,000 output tokens, at $0.50 per million: $0.008. The input is limited to 4,000 characters; counting 5,000 tokens with the instructions, at $0.10 per million: $0.0005. 30 × $0.0085 = about $0.26 per day at the very most ([prices](https://platform.claude.com/docs/en/about-claude/pricing) read on 17 December 2026).
- As a second safety net, set a monthly spend limit in the Claude Console.

## Cold starts

Cloud Run stops the API when nobody uses it. The next visit restarts it. To keep the wait short, the Docker image contains an archive of preloaded Java classes (CDS). The login page wakes the API up as soon as it opens, and explains the wait.
