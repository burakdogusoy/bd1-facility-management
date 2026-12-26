# Security Policy

BD1 Facility Management is an early-stage open-source project, **not yet security-audited or recommended for production deployments**.

## Supported versions

There is no stable or security-supported release at this time. The `main` branch is a development preview; security fixes may be applied there without a formal support guarantee.

## Reporting a vulnerability

**Do not disclose exploitable details, credentials, or personal data in a public GitHub issue.**

1. Check the repository's **Security** tab for **Report a vulnerability** or private vulnerability reporting.
2. If private reporting is available, use it to send reproduction steps, affected versions/commit, impact, and a suggested fix if possible.
3. If private reporting is not available, request a private contact channel from the maintainer without posting exploit details or proof-of-concept payloads publicly.

Repository: https://github.com/burakdogusoy/bd1-facility-management

Please avoid testing against systems you do not own or have permission to assess. Do not exfiltrate data, disrupt services, or access accounts without authorization.

There is currently no published security response-time or bounty commitment.

## Security considerations for operators

- Use an isolated local test deployment; the default Compose port binds to `127.0.0.1`.
- Set strong, unique values for `POSTGRES_PASSWORD` and `BD1_SECRET_KEY`. Never commit `.env`.
- Use HTTPS and secure reverse-proxy configuration before any public exposure.
- Do not use synthetic demo seeding on a live customer database.
- Review database backup and restore procedures, access logs, roles, retention, and software update practices before handling real data.
- Initial PostgreSQL schema scripts run only on a newly created empty volume; they are not database migrations.
- JWT authentication and role checks exist, but broader security testing, monitoring, recovery, and operational hardening remain incomplete.
- QR checkpoint visits are an operational log, not tamper-proof proof of on-site presence.

This policy may be revised as the project develops.
