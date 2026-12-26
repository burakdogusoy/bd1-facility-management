# BD1 Facility Management

**Open-source facility management and field operations platform.**

BD1 brings facilities, employees, maintenance tasks, fault reports, QR-based checkpoints, and operational reporting into one web application. It is designed as a practical foundation for residential communities, commercial properties, and mixed-use developments.

> **Project status:** Early development preview (`0.1.0-dev`). Automated builds and API/database integration tests are passing. BD1 is not yet audited, hardened, or approved for production use.

[![Backend CI](https://github.com/burakdogusoy/bd1-facility-management/actions/workflows/ci.yml/badge.svg)](https://github.com/burakdogusoy/bd1-facility-management/actions/workflows/ci.yml)
[![Frontend CI](https://github.com/burakdogusoy/bd1-facility-management/actions/workflows/frontend-ci.yml/badge.svg)](https://github.com/burakdogusoy/bd1-facility-management/actions/workflows/frontend-ci.yml)
[![Docker Integration](https://github.com/burakdogusoy/bd1-facility-management/actions/workflows/docker-ci.yml/badge.svg)](https://github.com/burakdogusoy/bd1-facility-management/actions/workflows/docker-ci.yml)

## Live demo

**[Explore the BD1 public demo](https://bd1-facility-demo.onrender.com/demo)** — no account required.

The hosted showcase uses **synthetic data** and exposes a **read-only** overview of three example facilities, operational tasks, faults, and checkpoint statistics. It cannot create or change records. An authenticated administrator account is **not** provided to public visitors.

The demo is hosted on a free Render web service with a separate free Neon PostgreSQL database. Free services may sleep when idle or become temporarily unavailable when usage limits are reached. This is a demonstration, **not** a production service or uptime guarantee.

## Features

- **Facility management:** Register and view properties and sites.
- **Employee management:** Maintain personnel records by facility.
- **Task operations:** Assign tasks, track progress, and record completion.
- **Fault management:** Report issues, set priorities, and manage resolution.
- **QR checkpoints:** Register operational checkpoints and record visits.
- **Analytics:** View dashboard metrics, employee task summaries, fault analysis, and location activity.
- **Role-based access:** Administrator, manager, supervisor, and employee permissions.
- **Languages and appearance:** Turkish and English UI, dark and light themes.
- **Data exports:** CSV export from operational reports.

QR scanning requires a supported browser, camera permissions, and HTTPS or localhost. A manual checkpoint-token entry option is also provided. A QR visit log is **not** proof of a person's physical presence.

## Technology stack

| Layer | Technology |
| --- | --- |
| Web UI | React, TypeScript, Vite |
| Web serving / API proxy | Nginx |
| API | Python, FastAPI |
| Database | PostgreSQL 16 |
| Authentication | JWT, Argon2 password hashing |
| Local deployment | Docker Compose |
| CI | GitHub Actions |

## Quick start

**Prerequisites:** Docker Engine/Desktop with Docker Compose support.

1. Clone the repository:

   ```bash
   git clone https://github.com/burakdogusoy/bd1-facility-management.git
   cd bd1-facility-management
   ```

2. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

3. Open `.env` and set **unique, nonempty** values for `POSTGRES_PASSWORD` and `BD1_SECRET_KEY`. You can generate random values with:

   ```bash
   python -c "import secrets; print(secrets.token_hex(24))"
   python -c "import secrets; print(secrets.token_hex(32))"
   ```

   Use the first value as `POSTGRES_PASSWORD` and the second as `BD1_SECRET_KEY`. Keep `.env` private; never commit secrets. For this setup, use a URL-safe database password.

4. Start the application:

   ```bash
   docker compose up -d --build
   ```

5. Create your first administrator interactively:

   ```bash
   docker compose exec backend python -m backend.create_admin
   ```

6. Open **http://127.0.0.1:8080** and sign in using the administrator credentials you created.

By default, the web port binds to `127.0.0.1` for local access only. The backend and database are not directly published to the host.

### Optional synthetic demo data

**Only run this in an isolated demo/test deployment.** The command inserts synthetic facilities, employees, tasks, faults, and QR checkpoints into the connected database.

```bash
docker compose exec -e BD1_ALLOW_DEMO_SEED=1 backend python -m backend.seed_demo
```

The current seed creates three demo facilities and skips facilities with matching demo names when rerun. It does not provide a general data-reset or rollback operation.

### Useful commands

```bash
docker compose ps
docker compose logs -f backend
docker compose down
```

`docker compose down` stops the services while keeping the named PostgreSQL data volume. **Do not use `docker compose down --volumes` against data you need to retain.**

## Development

Backend dependencies:

```bash
python -m pip install -r backend/requirements-db.txt
```

Start the API after configuring `DATABASE_URL`, `BD1_SECRET_KEY`, and an initialized database:

```bash
python -m uvicorn backend.main:app --reload
```

Frontend development:

```bash
cd frontend
npm install
npm run dev
```

The Vite development server proxies `/api` requests to the backend at `http://127.0.0.1:8000`.

## Automated verification

The repository includes four GitHub Actions workflows:

- **Backend CI:** Python compatibility, syntax, unit tests, and dependency checks.
- **Frontend CI:** TypeScript checking and production builds.
- **Docker Integration:** Builds and starts all services, checks the database schema and API routes, and runs database-backed workflow and demo-data tests against disposable CI data.
- **Demo Image CI:** Builds and smoke-tests the single-origin preview image.

Run API unit tests locally:

```bash
python -m pytest backend/test_main.py -v
```

The database-backed tests are deliberately gated by `BD1_RUN_INTEGRATION_TESTS=1`. Run them only against an isolated test database; the tests create and modify records.

## Architecture

```text
Browser
   |
   v
Nginx + React UI (:8080)
   |
   | /api/*
   v
FastAPI backend (:8000, internal)
   |
   v
PostgreSQL (:5432, internal)
```

Database schema files are applied automatically **only when PostgreSQL initializes a new, empty data volume**. Updating SQL files does not migrate an existing database. An explicit migration workflow is needed before production upgrades.

## Security and current limitations

- Use strong, unique secrets and do not expose `.env` or database backups.
- Public deployments require HTTPS, secure hosting, backup and recovery procedures, and additional operational hardening.
- The current login uses a short-lived JWT. There is no production-ready refresh-token or account-recovery flow.
- Camera scanning depends on browser support; manual QR-token entry is available.
- The application has not yet undergone an independent security assessment.
- Automated integration tests do **not** replace browser, device, accessibility, or real-world field tests.

Please report vulnerabilities privately to the repository maintainer instead of publishing exploit details in a public issue.

## Contributing

Contributions, bug reports, tests, documentation improvements, and constructive design discussions are welcome. Open an issue to discuss substantial changes before submitting a pull request. Please include reproduction steps for bugs and tests where applicable.

## License and credits

Source code is distributed under the [Apache License 2.0](LICENSE). Review the repository's license and notices before reusing project assets or branding; a separate brand-usage policy is planned.

**Project creator:** Burak Doğusoy  
**Website:** https://burakdogusoy.net

---

*BD1 is an evolving open-source project. Features, schemas, and APIs may change before the first stable release.*
