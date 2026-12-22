## What and why

<!-- The problem, why this is the fix, and the issue link (Fixes #N / Refs #N). -->

## Changes

-

## Evidence

<!-- Failing -> passing test output, command results, or before/after evidence. -->

## Verification

- [ ] `pnpm typecheck && pnpm lint && pnpm lint:types` (run relevant scopes)
- [ ] `bun run tools:check`
- [ ] `bun test tools/` (when tools or guard validators changed)
- [ ] `bun run tools:manifest --check` (model/feature changes; `bun run tools:manifest` run)
- [ ] `bun run tools:openapi-diff --base <base>` (API surface changes; `openapi:generate` run)
- [ ] `bun run tools:migration-guard --base <base>` (schema changes; `db:generate` + migration committed)
- [ ] `bun run tools:bundle-budget --api-dir <dry-run-dir>` / `--web-dir apps/web/dist` (bundle-affecting changes)
- [ ] `pnpm --filter @f1/api test:db:up && pnpm --filter @f1/api test` (API changes; local Postgres, never Neon)
- [ ] `pnpm --filter @f1/web build && pnpm --filter @f1/web test` (web changes)
- [ ] `pnpm --filter @f1/e2e typecheck && pnpm --filter @f1/e2e test` (route/UI flow changes)
- [ ] `cd data-engine && ruff check src tests scripts && mypy && pytest -v --cov=src --cov-fail-under=80` (data-engine changes)
- [ ] Model changes validated with `scripts/backtest.py` / `backtest_sprint.py` before refit; weights and manifest synced
- [ ] New behaviour is tested at the right seam (API integration, web loader/MSW, e2e smoke, pytest, tool test)
- [ ] Anything red or skipped is listed here with the reason

## UI before/after

<!-- Required when apps/web UI/public assets change. Each changed screen:
375px and 1280px, Before and After, Markdown images only (no raw HTML). -->

## Database

- [ ] No schema change
- [ ] Schema change — migration generated with `pnpm --filter @f1/api db:generate` and included

## Risk and merge danger

- Blast radius:
- Migration or API surface change:
- Dependency or env var change:
- Irreversible data impact:

## Data / free-tier / model impact

<!-- "Not applicable" or name the data-source, free-tier (Neon/Render/OpenF1/Cloudflare), ETL
idempotency or prediction-model impact and the updated docs/artifacts. -->

## Legal / privacy impact

<!-- "Not applicable" or name the personal-data/cookie/browser-storage/processor/privacy-page
change and updated files in docs/legal/ + the tools:legal result. -->

## Pre-PR review

Standards:
Spec:

<!-- pre-pr-review: PASS sha=REPLACE_WITH_HEAD_SHA -->

## Infra / runbook impact

<!-- env keys, migrations, workflows, runbooks updated or "none". -->

## Checklist

- [ ] Tests added or updated under the app's `tests/` directory (never co-located)
- [ ] No tests, scripts or local dev touch Neon (local Postgres via `docker-compose.test.yml` / `docker-compose.dev.yml`)
- [ ] Stays inside the free tiers: no new polling/cron/KV, no held DB connections across HTTP calls, heavy routes cached
- [ ] ETL writes stay idempotent (`INSERT ... ON CONFLICT DO UPDATE`) and hold no connection across HTTP calls
- [ ] No TCP drivers in `apps/api`; web data fetching stays in Astro frontmatter or the closed client-island allowlist
- [ ] Schema lives in `apps/api/src/db/schema/` and new FK/WHERE columns have a leading index
- [ ] Personal-data, cookie/storage, processor or legal-copy changes updated `docs/legal/**` and the privacy page, and `bun run tools:legal` passes
- [ ] Docs updated (`AGENTS.md`, `CONTRIBUTING.md`, `README.md`, `CODEMAP.md`, `docs/`, ADRs) where relevant

Closes #
