---
name: pre-pr-review
description: Run a fresh-context, two-axis review (Standards and Spec) before opening or updating a PR in F1 Intelligence Platform, and write the head-bound PASS marker only when both axes pass. Use before every PR or push.
---

# Pre-PR review

Run this in a **fresh context** that did not write the diff: a native subagent
when available (Claude `Agent`, T3 Code `subagent`/`delegate_task`), otherwise
a separate headless fresh session. If neither exists, stop and report the
blocker — do not review your own diff and call it fresh.

## Axes (run independently, report separately, never rerank)

1. **Standards** — read `AGENTS.md`, `CONTRIBUTING.md`, `CONTEXT.md`,
   `docs/agents/domain.md`, `docs/slop-detection.md`, `docs/testing.md`, the
   relevant `docs/*.md` and ADRs. Check:
   - critical constraints: no TCP drivers in `apps/api`, API read-only (no write
     endpoints, no writes on GET), Drizzle schema only in
     `apps/api/src/db/schema/`, Astro data fetching server-side or in the closed
     client-island/raw-fetch allowlists, ETL idempotency (`ON CONFLICT DO
     UPDATE`), no held DB connections across HTTP calls, no `sleep()` in jobs,
     tests never touch Neon, no new KV binding/cron trigger/polling, cache
     policies preserved;
   - prediction-model rules: every feature computable from races before the
     predicted one, sprint's own result never a feature, model changes validated
     by the local backtest before refit, `docs/feature-weights.json`,
     `docs/models.json`, committed weights and the API manifest in sync, podium
     chance GP-only, `circuits.overtake_rate` unchanged after seed;
   - structure and anti-slop: module/layer conventions, ESLint `max-lines`
     budgets, anti-slop rules, tests under `tests/` (never co-located), leading
     index on new FK/WHERE columns, bounded/paginated responses, batched Drizzle
     queries (no per-row loops), no sequential independent awaits, closed cache
     and error contracts;
   - test quality: transport-seam behavior tests (API integration, web loader /
     MSW / jsdom, pytest with fake DB or `RaceHistory`, e2e smoke, tool test),
     red → green evidence, no skipped/focused tests, no weakened assertions, new
     behavior covered;
   - comments accurate and not restating code; no suppressors/debug/todo
     placeholders added;
   - docs/artifacts sync: generated migration for schema changes, OpenAPI
     regenerated + `tools:openapi-diff`, `docs/api-reference.md`, `CODEMAP.md`,
     manifest regenerated + `tools:manifest --check`, `docs/feature-weights.json`
     / `docs/models.json`, `CONTEXT.md` terms, ADRs for new decisions, docs index
     and runbooks when procedures change;
   - **legal/privacy hard stops:** new personal data/accounts/analytics, cookies
     or browser storage, third-party scripts/APIs/processors or env keys,
     uploads, tracking or public exposure is reflected in
     `docs/legal/compliance-register.md`, `processors.json` /
     `storage-inventory.json`, `open-questions.md` and the published privacy
     page (`apps/web/src/pages/privacy.astro`), and `bun run tools:legal` /
     `bun run tools:check` passes. If a legal fact is unknown, it must be in
     `docs/legal/open-questions.md` — never invented;
   - **data/free-tier/model hard stops:** new data-source, schema, cache,
     free-tier config, prediction feature/weight or backtest change is reflected
     in the affected docs/artifacts and guards (`bun run tools:check`,
     `bun run tools:manifest --check`, backtest evidence in the PR body). If a
     data or free-tier fact is unknown, it must be reported as an open question,
     never invented.
   Use the repo's standards, not generic preference; only flag concrete
   violations with a file:line and proof.
2. **Spec** — read the GitHub issue, parent epic/PRD, acceptance criteria and
   scope in/out (and linked ADRs/specs). Check missing or partial requirements,
   scope creep, wrong implementation/domain vocabulary (`CONTEXT.md`), and
   unlinked follow-ups. Quote the acceptance criterion or requirement for each
   finding.

## Evidence rules

- Every finding needs `file:line` and proof: a failing test/repro/command output
  or the exact quoted criterion. Findings without proof go under `Dropped` and
  are not blockers.
- Do not edit files in review; do not run destructive commands or touch Neon.
  You may run read-only verification (`bun run tools:check`, `bun test tools/`,
  targeted tests/lint) to confirm evidence.
- Return separate `## Standards` and `## Spec` sections with PASS/FAIL,
  findings and one-line totals. The author fixes findings, then re-runs both
  axes in a new fresh context.

## PR body and marker

When both axes pass, add to the PR body (or have the author add):

```markdown
## Pre-PR review

Standards: PASS — <one line>
Spec: PASS — <one line>

<!-- pre-pr-review: PASS sha=<40-char-head-sha> -->
```

The marker must match the current head commit (`git rev-parse HEAD`); any new
push invalidates it. Also verify before opening/updating the PR:

- issue link (`Fixes #N` / `Refs #N`), evidence from red→green, commands
  actually run, and anything red/skipped with a reason;
- UI changes include before/after evidence at 375px and 1280px, Markdown images
  only (no raw HTML `<img>`);
- database checklist answered; data/free-tier/model section is `Not applicable`
  or names the docs/artifacts updated and their check results; legal/privacy
  section is `Not applicable` or names the updated `docs/legal/` files + privacy
  page and the `tools:legal` result;
- no secrets, tokens, `.env`/`.dev.vars` content or production data in the diff
  or PR body;
- no bot/agent comments were posted on the issue/PR.
