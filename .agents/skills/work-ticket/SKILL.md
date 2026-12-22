---
name: work-ticket
description: Drive a GitHub issue end-to-end to a PR without pausing between stages — read the spec, write a failing test, implement, verify, run data/free-tier/model checks, fresh-context pre-PR review, and open a PR with evidence. Use when the user gives an issue number/URL (e.g. #123) or asks to implement a ticket/issue.
---

# Work a ticket (drive mode)

Run this workflow as one uninterrupted drive from a GitHub issue to a pull
request. Invoking this skill grants explicit permission to commit, push and
open/update the PR for this ticket (still never merge, tag or push to `master`
unless explicitly asked). Do not ask for approval between stages. Stop only on a
real blocker: missing product/data/free-tier/model decision, a secret or
credential you cannot obtain, a new dependency or scope change, irreversible
data risk (a Neon write, a destructive migration), unresolved conflict, a red
gate you cannot fix, or no fresh-context reviewer available for the pre-PR
review.

## 1. Read and validate the ticket

- Fetch the issue with comments using the repo's tracker conventions
  (`docs/agents/issue-tracker.md`):
  `gh issue view <number> --comments` or
  `gh issue view <number> --json number,title,body,labels,comments,parent,subIssues,blockedBy`.
- Read the parent epic/PRD, blocking issues and linked ADRs/specs. Check the
  issue has an outcome, scope in/out, binary acceptance criteria and context.
  If a required decision is missing, stop and report it with a proposed answer —
  never invent product, data-source, free-tier or model decisions.
- Before exploring code, read `AGENTS.md`, `CONTEXT.md` (use its exact domain
  vocabulary), `docs/agents/domain.md`, the relevant `docs/*.md` (architecture,
  data-pipeline, database-schema, prediction-model, frontend, testing) and the
  ADRs that touch the area.
- **Do not read `.env`, `.dev.vars`, tokens, secrets, production logs or
  real user data.** Never paste them into prompts, issues, commits, tests or
  PRs. `PROD_DATABASE_URL` is only for the local snapshot script, never tests.
- **Data / free-tier / model trigger:** if the work touches ETL/ingest/backfills,
  a data source (OpenF1/Jolpica/FastF1/F1DB), schema/migrations, caching or
  edge/snapshot routes, free-tier config, prediction features/weights/models or
  shared response shapes, check the Critical Constraints and Prediction Model
  rules in `AGENTS.md` and the relevant `docs/`. Stop and report when a data or
  free-tier fact is unknown (never invent it).
- **Legal/privacy trigger:** if the work touches personal data, accounts/auth,
  cookies or browser storage, a new third-party script/API/processor or env key,
  uploads, tracking, user content/moderation, public exposure or legal copy, run
  the `legal-review` skill during implementation; update `docs/legal/**` and the
  published privacy page (`apps/web/src/pages/privacy.astro`) in the same change.
  Stop for an operator/lawyer decision when `docs/legal/open-questions.md` has
  no answer (for example a new analytics/processor or a future accounts feature).
  Never invent compliance claims.

## 2. Prepare the workspace

- Use the harness's worktree if it provides one (T3 Code/Claude Code/Codex
  worktrees); otherwise create a branch from `master` in the current checkout
  (`feat/<slug>`, `fix/<slug>`, `chore/<slug>`). Never create sibling worktrees,
  never `git stash` unrelated changes, never force-push, never edit files
  unrelated to the ticket.
- If the working tree already has uncommitted changes from someone else, leave
  them alone and warn the user if they conflict with the ticket.
- Follow `AGENTS.md`: pnpm owns workspace dependencies and the single root
  `pnpm-lock.yaml` (never run `bun install`/`bun add`/`bunx`), Bun runs tests,
  scripts and `tools/`, tests live under the app's `tests/` directory (never
  co-located with source), data-engine is Python 3.12.

## 3. TDD and implementation

- Find the nearest existing tests and the highest stable transport seam:
  API integration through `app.request()` against local Postgres
  (`apps/api/tests/integration/...`), API unit (`apps/api/tests/unit/...`),
  web page-data loader via MSW or a jsdom component test
  (`apps/web/tests/unit/...`), e2e smoke + fixture (`apps/e2e/tests/smoke/...`),
  pytest with `FakeConnection`/`RaceHistory` (`data-engine/tests/...`), or a
  deterministic tool test (`bun test tools/`). Never add tests beside source.
- Write the failing test first, run it and record the red output. Then implement
  the smallest complete change that makes it green.
- Respect the guardrails in `AGENTS.md`:
  - anti-slop rules (no `as any`, no `as unknown as Foo` without a `// SAFETY:`
    comment directly above it, no non-null assertions in src, no conditional
    empty-object spreads, no `.only`/disabled tests, no module mocks outside
    the allowlists, no `fetch()` in an Astro `<script>`, no API writes, no
    `pgTable()` outside `apps/api/src/db/schema/`, closed allowlists for client
    islands, raw `fetch` and `PUBLIC_*` env reads);
  - ESLint `max-lines` budgets (extract, never raise the limit);
  - no sequential independent awaits, no N+1 queries (Drizzle joins/batched
    queries), bounded/paginated lists, correct cache policy, leading indexes on
    new FK/WHERE/JOIN columns;
  - Astro data fetching in frontmatter (only allowlisted islands fetch), no TCP
    drivers in `apps/api`, API has no write endpoints;
  - ETL writes idempotent (`INSERT ... ON CONFLICT DO UPDATE`), no DB
    connection held across HTTP calls, no `sleep()` in jobs, new ETL steps ride
    the existing worker cycle, no new KV/cron/polling;
  - prediction features computable only from races before the predicted one; a
    sprint's own result is never a feature.
- Add no placeholder/TODO/FIXME/debug logging or suppressors. Do not weaken or
  delete tests to make a gate pass; fix the cause.
- Database changes: update the Drizzle schema under `apps/api/src/db/schema/`,
  run `pnpm --filter @f1/api db:generate`, include the migration, and update
  `docs/database-schema.md` when tables/columns change.
- API surface changes: regenerate the OpenAPI snapshot
  (`pnpm --filter @f1/api openapi:generate`), run `tools:openapi-diff`, update
  `docs/api-reference.md` and keep e2e fixtures typed against the API types.
- Prediction model changes: validate with `scripts/backtest.py` /
  `scripts/backtest_sprint.py` on the local snapshot before refitting with
  `scripts/fit_model_v4.py`; keep `docs/feature-weights.json`,
  `docs/models.json`, `data-engine/src/models/*.json` and the manifest in sync
  (`bun run tools:manifest`).
- Docs/conventions: update `AGENTS.md`/`CONTRIBUTING.md` only when a convention
  changed, `CONTEXT.md` for new domain terms, `docs/adr/` for a new decision
  that is hard to reverse or surprising, and `CODEMAP.md` for new source files.
  Personal-data/storage/processor/legal-copy changes update `docs/legal/**` and
  `apps/web/src/pages/privacy.astro` in the same change; run `legal-review`.

## 4. Verify and document

Run targeted tests while iterating, then the full loop for the touched scopes
from the repo root:

```bash
bun run tools:check
```

- API changes: `pnpm --filter @f1/api typecheck`, `lint`, `lint:types`,
  `pnpm --filter @f1/api db:generate` + `git diff --exit-code -- apps/api/drizzle/migrations`,
  `pnpm --filter @f1/api openapi:generate` + diff, `pnpm --filter @f1/api test:db:up`
  then `pnpm --filter @f1/api test` (unit + integration; local Postgres, never
  Neon), `pnpm --filter @f1/api test:coverage`, and the Worker dry-run +
  `bun run tools:bundle-budget --api-dir <dir>` when bundle-affecting.
- Web changes: `pnpm --filter @f1/web build`, `typecheck`, `lint`, `lint:types`,
  `test:coverage`, and `bun run tools:bundle-budget --web-dir apps/web/dist`
  when client JS changes.
- E2E: `pnpm --filter @f1/e2e typecheck`, `lint`, `lint:types`, and
  `pnpm --filter @f1/e2e test` (or `test:smoke`) when flows, routes or UI change.
- Data-engine changes: `cd data-engine && ruff check src tests scripts && mypy &&
  pytest -v --cov=src --cov-fail-under=80`; run affected jobs/backfills only
  against the local snapshot or local Postgres, never Neon.
- Tooling/docs changes: `bun run tools:check`, `bun test tools/` when tools
  changed, and `bun run tools:manifest --check`, `tools:openapi-diff --base <ref>`,
  `tools:migration-guard --base <ref>` as applicable.
- Legal/privacy changes: update `docs/legal/compliance-register.md`,
  `processors.json`, `storage-inventory.json`, `open-questions.md` and the
  privacy page as applicable in the same change; run `bun run tools:legal` (or
  `bun run tools:check`).
- Record in the PR body the exact commands actually run and anything red or
  skipped with the reason. Never claim a check you did not run.

## 5. Fresh-context pre-PR review

- Run the `pre-pr-review` skill in a fresh context that did not write the diff
  (native subagent when available, e.g. Claude `Agent` / T3 Code `subagent` or
  `delegate_task`; otherwise a separate fresh session). If no fresh reviewer is
  available, stop and report the blocker instead of faking the pass marker.
- Fix findings and re-run both axes until Standards and Spec both PASS. Only
  then add the `## Pre-PR review` section and head-bound marker
  `<!-- pre-pr-review: PASS sha=<40-char-head-sha> -->` to the PR body with the
  exact current head SHA. Any new commit invalidates the marker.

## 6. PR and tracker update

- Commit using the `commit` skill's conventional format and project scopes, push
  the branch and open or update one PR using
  `.github/pull_request_template.md` / `docs/agents/templates/pr-body.md`:
  what & why, changes, evidence (red→green), verification commands actually run,
  UI before/after at 375px and 1280px for UI changes (Markdown images only; no
  raw HTML), database checklist, risk and merge danger, data/free-tier/model
  impact, infrastructure or runbook impact, legal/privacy impact, pre-PR review
  section with marker, and issue link (`Fixes #N` or `Refs #N`).
- Do not add bot/agent comments to the issue or PR; put evidence in the PR body
  and update the issue with a normal status only when asked/appropriate. Never
  merge, tag or push to `master` unless explicitly asked.
- Report the final state: issue/PR link, head SHA, commands actually run, any
  red/skipped checks, and any blocker that stopped the drive.
