# BD1 Demo Deployment Plan

**Status:** Planning / preparation. The application has passed Docker integration tests, but no publicly hosted demo has been deployed or validated yet.

This guide documents a low-cost route to a public **synthetic-data demo**, not a production installation.

## Hosting decision: Render for a temporary preview

Render currently supports free Docker web services with managed HTTPS and a public `onrender.com` URL. A free web service may spin down after 15 minutes of inactivity, requiring a cold start on the next request. Render's free PostgreSQL database is limited to **1 GB and 30 days**; it is **not permanent free storage**.

Sources:
- https://render.com/docs/free
- https://render.com/docs/blueprint-spec
- https://render.com/docs/infrastructure-as-code

For a long-term demo, choose a durable database/storage option and understand the resulting costs before upgrading. No paid services should be enabled without the account owner's explicit decision.

## Proposed preview architecture

```text
HTTPS browser
      |
      v
One public web service (static React assets + FastAPI)
      |
      v
Isolated managed PostgreSQL database
```

The current local Docker Compose stack remains the canonical self-hosted configuration. Its three containers are intended for one Docker host and **cannot be deployed unchanged as a single Render web service**.

A dedicated demo image and deployment configuration must be implemented and verified before linking a Render account.

## Checklist before making the demo public

- [ ] Build a dedicated, non-root demo image that serves the compiled React UI and the API through one public HTTPS origin.
- [ ] Add health checks, expected port binding, and a smoke test for the demo image.
- [ ] Provision an **isolated** PostgreSQL database; never point the demo at a customer or production database.
- [ ] Initialize the schema on the empty demo database using reviewed, ordered SQL files.
- [ ] Create an administrator credential securely, without committing or exposing its password.
- [ ] Load only synthetic demonstration data.
- [ ] Implement reset/rebuild procedures suitable for an ephemeral, public demo.
- [ ] Limit account privileges and decide which capabilities should be read-only for anonymous demo visitors.
- [ ] Confirm TLS, browser routes, QR/manual-entry flow, accessibility, and mobile layouts.
- [ ] Confirm database expiration date, backup policy, and usage limits.
- [ ] Record the real public URL only **after** a successful manual browser smoke test.

## Operational security

Do not publish a shared privileged administrator login for an unrestricted public demo. A demo account with create/update permissions can be abused, and repeated demo visits can contaminate reports. Prefer a restricted read-only tour or isolated sessions when available.

Never use actual customer, building access, employee, or QR security data in screenshots or demo exports.

The project's current role-based access controls and automated tests are useful foundations, but they do not replace security review or production hardening.

## Account setup (when the demo image is ready)

1. Sign into Render at https://dashboard.render.com/.
2. Connect the GitHub repository `burakdogusoy/bd1-facility-management` with only the permissions needed.
3. Review the proposed services and **all displayed costs**, even when selecting free resources.
4. Configure the required environment secrets in Render. Never add them to repository files.
5. Deploy, inspect service logs, and exercise the app using synthetic data.
6. Test the public URL from a fresh browser session before adding it to README.

**Do not run this setup yet:** the repository still needs its dedicated public-demo image, initialization procedure, and end-to-end checks.

## Local verification

Until hosted deployment is ready, the fully supported demo route is local Docker Compose:

```bash
cp .env.example .env
# Set strong POSTGRES_PASSWORD and BD1_SECRET_KEY in .env
docker compose up -d --build
docker compose exec backend python -m backend.create_admin
docker compose exec -e BD1_ALLOW_DEMO_SEED=1 backend python -m backend.seed_demo
```

Open http://127.0.0.1:8080.

Do not enable demo data seeding on a database containing real information. Do not run `docker compose down --volumes` unless you intentionally want to delete the database volume.
