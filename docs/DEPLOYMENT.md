# BD1 Demo Deployment Plan

**Status:** Planning / preparation. The application has passed Docker integration tests, but no publicly hosted demo has been deployed or validated yet.

This guide documents a low-cost route to a public **synthetic-data demo**, not a production installation.

## Hosting decision: Render Free web service + Neon Free PostgreSQL

**Zero-cost requirement:** Use a Render **Free** Docker web service for the public HTTPS URL, paired with a separate **Neon Free** PostgreSQL project. Render's web service sleeps after 15 minutes without requests and has a cold start. **Do not select Render's free PostgreSQL** for the intended longer-running demo: it expires after 30 days. Neon Free currently has no fixed 30-day expiration, but has enforceable usage limits: 1 GB PostgreSQL storage and 100 CU-hours/month per project, plus 5 GB/month network egress. Never enable paid usage or upgrades without the owner's explicit approval.

Sources:
- https://render.com/docs/free
- https://render.com/docs/blueprint-spec
- https://render.com/docs/infrastructure-as-code
- https://neon.com/docs/introduction/plans
- https://neon.com/pricing

This plan must remain within $0/month free tiers. Free-tier quotas, suspension, maintenance, and terms can change. If a limit is reached, accept temporary suspension or reduce usage: **do not upgrade to paid**. Never provision a paid service.

## Proposed preview architecture

```text
HTTPS browser
      |
      v
One public web service (static React assets + FastAPI)
      |
      v
Neon Free PostgreSQL (isolated, remote, SSL/TLS)
```

The current local Docker Compose stack remains the canonical self-hosted configuration. Its three containers are intended for one Docker host and **cannot be deployed unchanged as a single Render web service**.

A dedicated demo image and deployment configuration must be implemented and verified before linking a Render account.

## Checklist before making the demo public

- [ ] Build a dedicated, non-root demo image that serves the compiled React UI and the API through one public HTTPS origin.
- [ ] Add health checks, expected port binding, and a smoke test for the demo image.
- [ ] Provision an **isolated Neon Free** PostgreSQL database; never point the demo at a customer or production database. Confirm the external connection string requires TLS and uses the appropriate driver parameters.
- [ ] Initialize the schema on the empty demo database using reviewed, ordered SQL files.
- [ ] Create an administrator credential securely, without committing or exposing its password.
- [ ] Load only synthetic demonstration data.
- [ ] Implement reset/rebuild procedures suitable for an ephemeral, public demo.
- [ ] Limit account privileges and decide which capabilities should be read-only for anonymous demo visitors.
- [ ] Confirm TLS, browser routes, QR/manual-entry flow, accessibility, and mobile layouts.
- [ ] Confirm current Render Free and Neon Free quotas, database recovery/backup limitations, and usage limits.
- [ ] Record the real public URL only **after** a successful manual browser smoke test.

## Operational security

Do not publish a shared privileged administrator login for an unrestricted public demo. A demo account with create/update permissions can be abused, and repeated demo visits can contaminate reports. Prefer a restricted read-only tour or isolated sessions when available.

Never use actual customer, building access, employee, or QR security data in screenshots or demo exports.

The project's current role-based access controls and automated tests are useful foundations, but they do not replace security review or production hardening.

## Account setup (when the demo image is ready)

1. Sign into Render at https://dashboard.render.com/.
2. Connect the GitHub repository `burakdogusoy/bd1-facility-management` with only the permissions needed.
3. Create a separate Neon project using **only the Free plan**. Keep its credentials private.
4. Review the Render web service and **all displayed costs**; choose **Free** only and decline any paid upgrade.
5. Configure the Neon connection URL, a unique signing key, and other required secrets in Render. Never add them to repository files.
6. Deploy, inspect service logs, and exercise the app using synthetic data.
7. Test the public URL from a fresh browser session before adding it to README.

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
