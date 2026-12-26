# Frappe Faker — Agent Notes

Python Frappe app (`frappe_faker/`, Python 3.14, Frappe v16) plus a Vue 3 SPA (`frontend/`).

## Site safety

`generate_and_insert` commits to the database during a run, and `bench faker` runs as Administrator.
Run tests and `bench faker` only against a dedicated `test_*` site, never a shared or demo site.
In Docker/Frappe Manager setups, run `bench` inside the bench container as its bench user.

## Verification

Run Ruff, Prettier and ESLint from the app root.

```bash
pre-commit run --all-files
```

Run a full local Semgrep scan. CI uses `semgrep ci`.

```bash
git clone --depth 1 https://github.com/frappe/semgrep-rules.git /tmp/frappe-semgrep-rules  # skip if present
uvx semgrep scan --error --config /tmp/frappe-semgrep-rules/rules --config r/python.lang.correctness frappe_faker
```

Run backend tests from the bench root. The tests mock LLM calls and require no API key.

```bash
bench new-site test_site --install-app frappe_faker  # once, enter passwords when prompted
bench --site test_site set-config allow_tests true
bench --site test_site run-tests --app frappe_faker
# Targeted while iterating: add --module frappe_faker.tests.test_inserter (or --test test_name)
```

Run frontend checks from the app root. Prettier handles formatting.

```bash
cd frontend
yarn lint      # Biome lint only
yarn test:run  # Vitest, single pass (non-watch)
```

Build from the bench root. CI also verifies that each asset in the generated HTML exists.

```bash
bench build --app frappe_faker
entry=apps/frappe_faker/frappe_faker/www/faker.html
urls=$(grep -oE '/assets/frappe_faker/[^"]+' "$entry") && printf '%s\n' "$urls" | xargs -I{} ls "sites{}"
```
