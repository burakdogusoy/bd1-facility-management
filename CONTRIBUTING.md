# Contributing to BD1 Facility Management

Thank you for your interest in improving BD1. Contributions of any size are welcome: bug reports, documentation, translations, tests, accessibility improvements, and carefully scoped code changes.

BD1 is an early-stage project. APIs, schemas, and UI flows may change before a stable release.

## Before you begin

- Read [README.md](README.md) for the supported feature set and local installation.
- Search [existing issues](https://github.com/burakdogusoy/bd1-facility-management/issues) to avoid duplicate work.
- For substantial features or schema changes, open an issue to discuss the approach before implementing.
- Do not upload customer information, real employee data, database dumps, private keys, passwords, or personal details.
- For security vulnerabilities, follow [SECURITY.md](SECURITY.md) rather than posting exploit details in public issues.

## Get the project running

1. Fork the repository and create a descriptive branch.
2. Follow the Docker Compose quick start in [README.md](README.md).
3. Use an **isolated test database** for database-backed tests.
4. Make the smallest change that solves the problem and document user-visible behavior.

### Backend checks

```bash
python -m pip install -r backend/requirements-db.txt
python -m compileall -q backend
python -m pytest backend/test_main.py -v
```

Database-backed tests are enabled only when `BD1_RUN_INTEGRATION_TESTS=1`. They write data to the configured database. Do not enable this flag against a production database.

The GitHub Docker integration workflow uses a disposable PostgreSQL database and runs the API workflow and demo-seed tests.

### Frontend checks

```bash
cd frontend
npm install
npx tsc --noEmit
npm run build
```

## Coding principles

- Prefer readable, focused changes over large refactors.
- Preserve role-based access and facility boundaries in all API changes.
- Use parameterized SQL; never interpolate untrusted data into queries.
- Validate input and handle errors without exposing secrets.
- Keep Turkish and English translations synchronized for new UI text.
- Preserve keyboard accessibility and responsive behavior.
- Add or update automated tests when changing business rules.
- Explain any database schema or deployment changes. SQL initialization files run only for new database volumes; they are not a migration mechanism.

## Pull request checklist

- [ ] The change addresses a documented issue or a clearly described problem.
- [ ] Relevant tests and builds pass locally, or limitations are explained.
- [ ] No secrets, personal information, or generated build directories are committed.
- [ ] New UI text is translated into Turkish and English.
- [ ] The pull request explains the change, any migration impact, and how it was tested.
- [ ] Screenshots are provided when they help review a visual change.

## Review and maintenance

Maintainers may request revisions, prioritize issues, or decline contributions that do not fit the project scope. Submission does not guarantee merge. Please keep issue discussions respectful and focused on reproducible behavior.

## License

By submitting a contribution, you agree that it may be distributed under this repository's [Apache License 2.0](LICENSE). Only contribute material you are authorized to license. For name and logo usage, see [BRANDING.md](BRANDING.md).
