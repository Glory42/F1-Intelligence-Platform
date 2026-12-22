# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the
codebase.

## Before exploring, read these

- **`CONTEXT.md`** at the repo root — the glossary (Race, Grand Prix, Classification, DNF,
  Prediction, Feature Score, Backfill, Repair, Health Score, ...). This is a single-context repo;
  there is no `CONTEXT-MAP.md`.
- **`docs/adr/`** — read ADRs that touch the area you're about to work in. Currently:
  - `0000-legacy-decisions.md` — legacy decisions carried over from before the ADR series.
  - `0001-apps-layout-scoped-to-js-bun.md` — `apps/` is JS/Bun-only; `data-engine/` sits outside it (workspace note superseded by 0018).
  - `0002-dnf-includes-dsq-and-dns.md` — DNF deliberately includes DSQ and DNS.
  - `0003-integration-tests-run-on-local-postgres.md` — API integration tests run against local Postgres, never Neon.
  - `0004-openf1-requests-are-paced-and-budgeted.md` — OpenF1 request pacing and budget; no sleeping in jobs.
  - `0005-api-responses-are-edge-cached.md` — heavy API routes use `Cache-Control` + `edgeCache()` with stale-if-error.
  - `0006-race-events-carry-a-session-type.md` — race events are tagged `race`/`sprint`; live ingest reads finished sessions.
  - `0007-title-odds-sample-plackett-luce-from-win-probabilities.md` — title odds sampling model.
  - `0008-telemetry-stored-as-resampled-jsonb-per-lap.md` — telemetry shape in JSONB.
  - `0009-drivers-are-unique-per-person-and-pre-2018-results-come-from-f1db.md` — driver identity and F1DB history.
  - `0010-gp-model-is-a-fitted-conditional-logit.md` — `weighted-v4` GP model and no-lookahead features.
  - `0011-live-ingest-reads-openf1-and-jolpica.md` — live ingest sources (FastF1 only for schedule/pre-2023 backfills).
  - `0012-api-reads-go-through-a-versioned-kv-cache.md` — superseded KV read cache (KV writes exhausted); history only.
  - `0013-r2-snapshot-store-behind-the-edge-cache.md` — R2 snapshot store behind the edge cache.
  - `0014-sprint-model-reuses-the-gp-weights.md` — `sprint-v3` uses the GP weights on the sprint grid.
  - `0015-forecast-before-qualifying.md` — pre-qualifying forecast from `previous_lineup`.
  - `0016-share-images-rendered-in-a-github-action.md` — share images rendered by a GitHub Action into R2.
  - `0017-anti-slop-guardrails.md` — lint rules, structural checks and repo audits.
  - `0018-pnpm-workspace-single-lockfile.md` — pnpm owns the single root lockfile; Bun stays the runtime.
  - `0019-agentic-development-system.md` — issue→PR workflow skills, templates, lessons registry and agent audit.
  - `0020-lightweight-legal-compliance.md` — no-visitor-data legal baseline: docs/legal, privacy page, legal skills and the deterministic guard.

Record decisions as ADRs when they are made; don't create speculative context files or ADRs upfront.
Update `CONTEXT.md` when a domain term is resolved or a new one enters the vocabulary.

## File structure

```
/
├── CONTEXT.md
├── docs/adr/
│   ├── 0000-legacy-decisions.md
│   ├── 0001-apps-layout-scoped-to-js-bun.md
│   ├── ...
│   ├── 0017-anti-slop-guardrails.md
│   ├── 0018-pnpm-workspace-single-lockfile.md
│   ├── 0019-agentic-development-system.md
│   └── 0020-lightweight-legal-compliance.md
├── apps/
│   ├── api/
│   ├── web/
│   ├── e2e/
│   └── og/
├── packages/          # shared platform-neutral workspace packages (@f1/*); reserved
├── tools/             # repo-local guards/generators
└── data-engine/       # Python ETL jobs on Render
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a
test name), use the term as defined in `CONTEXT.md`. Don't drift to synonyms the glossary
explicitly avoids (for example "Track" for Circuit, "Status" for Classification, "Recap" for
Scorecard, "whip"/"backfill" for Repair, or "Race" when Grand Prix is meant).

If the concept you need isn't in the glossary yet, that's a signal — either you're inventing
language the project doesn't use (reconsider) or there's a real gap (note it for `CONTEXT.md`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0010 (GP model is a fitted conditional logit) — but worth reopening because…_
