# Contributing

## Prerequisites

- [Bun](https://bun.sh/) (runtime for scripts, tests, tools and the OG renderer)
- [pnpm](https://pnpm.io) 12.16.1 and Node 26 (matching `packageManager` and `.nvmrc`; pnpm owns the single root lockfile)
- Python 3.12 (pinned in `data-engine/.python-version`)
- Docker (local dev and API integration tests run against local Postgres, never Neon)
- Read access to Neon (`PROD_DATABASE_URL`), only to fill the local snapshot

Never run `bun install` or `bun add`: dependencies come from the root `pnpm-lock.yaml`.

## Local Setup

```bash
# All at once (apps/api, apps/web, apps/e2e, apps/og) from the repo root
pnpm install

# API
pnpm --filter @f1/api dev

# Frontend
pnpm --filter @f1/web dev

# Data engine
cd data-engine
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # points at the local snapshot by default

# Local database: one read-only dump of Neon into docker-compose.dev.yml
PROD_DATABASE_URL=postgresql://...neon.tech/... python scripts/dev_snapshot.py
```

Then point `apps/api/.dev.vars` at the snapshot: `DATABASE_URL=postgres://f1:f1@localhost:4446/f1_dev`
and `NEON_FETCH_ENDPOINT=http://localhost:4446/sql`. Schema changes: `pnpm --filter @f1/api db:generate` +
`pnpm --filter @f1/api db:migrate` (the DB is migrate-tracked: not `db:push`).

Run both apps with `pnpm dev` from the repo root: the API on `:8787`, the site on `:4321`.

## Before Pushing

A husky pre-commit hook (`lint-staged.config.mjs`) runs `typecheck` + `lint` for whichever of
`apps/api/` / `apps/web/` has staged files. `lint` enforces each app's tiered ESLint `max-lines`
budget (extract code rather than raising it) and the fast anti-slop rules in
`tools/eslint-plugin-f1/`. A pre-push hook runs the root `typecheck`, `lint` and `lint:types`
commands: the type-aware pass checks floating/misused promises and unnecessary assertions. The
`commit-msg` hook validates conventional type/scope and rejects `Co-Authored-By` trailers.

```bash
pnpm lint           # API + web + e2e, fast syntax pass
pnpm lint:types     # API + web + e2e, type-aware pass
pnpm typecheck      # tsc for API/e2e, astro check for web
bun run tools:check # repo guards: agent audit, docs/CODEMAP drift, skills parity, free-tier config, no bun.lock
bun test tools/      # unit tests for the repo guard validators
```

CI is path-aware: PRs run `Classify Changes` (`tools/ci-changes/`) plus only the affected jobs, and
the always-on `CI Required` aggregator is the single status check to require in branch protection;
pushes to `master` run the full suite. See [`docs/testing.md`](docs/testing.md#ci-githubworkflowstestyml).

**API**: type-check, lint, tests:
```bash
cd apps/api && pnpm run typecheck && pnpm run lint && pnpm run lint:types
cd apps/api && pnpm run test:unit
cd apps/api && pnpm run test:db:up && pnpm run test:integration
```

**Frontend**: build to catch TypeScript errors, then lint and test:
```bash
cd apps/web && pnpm run build && pnpm run typecheck && pnpm run lint && pnpm run lint:types && pnpm run test
cd apps/e2e && pnpm run lint && pnpm run typecheck && pnpm run test   # Playwright smoke tests
```

**Python**: `cd data-engine && ruff check src tests scripts && mypy && pytest`, and run any affected
jobs locally against the local snapshot (never Neon). See [`docs/testing.md`](docs/testing.md).

## Code Style

- TypeScript strict mode everywhere: no `any`
- Python type hints on all function signatures
- No comments explaining what code does: name things clearly
- Only comment WHY when it's non-obvious (a hidden constraint, a workaround)
- No `console.log` in production code

The anti-slop rules and the structural checks behind them are recorded in
[ADR 0017](docs/adr/0017-anti-slop-guardrails.md). The boundary between "this can be a lint rule" and
"this needs review" is [`docs/slop-detection.md`](docs/slop-detection.md).

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/) with project scopes:

```
feat(prediction): ...
fix(web): ...
style(navbar): ...
data(etl): ...
chore(db): ...
```

Scopes: `web`, `api`, `db`, `etl`, `navbar`, `prediction`, `races`, `drivers`, `teams`, `ui`, `config`

## Critical Rules

- **Never use TCP drivers (`pg`, `postgres`) in `apps/api/`**: Cloudflare Workers require `@neondatabase/serverless`
- **Never deploy via CLI**: push to GitHub; Cloudflare deploys automatically
- **Never write through the API from Python**: ETL writes directly to Neon
- **All ETL jobs must stay idempotent**: `INSERT ... ON CONFLICT DO UPDATE` always
- **All data fetching in Astro frontmatter**: never in `client:*` islands (only `GlobalSearch`,
  `DriverCompareTool` and `TeamCompareTool` are exempt: their data depends on user input)
- **Schema lives in `apps/api/src/db/schema/`**: never inline in route files
- **Stay inside the free tiers**: local dev and tests never touch Neon, no Workers KV, heavy routes cached
  (see `docs/plans/intelligence-platform-roadmap.md` §1–§2)

## Working with coding agents

The repo ships instructions for AI coding agents, checked in so every tool starts from the same context:

- [`AGENTS.md`](AGENTS.md): the guide every coding agent follows: architecture, constraints and conventions
  (Codex, opencode and others read it directly; Claude Code reads the same file through `CLAUDE.md`'s import)
- [`CLAUDE.md`](CLAUDE.md): imports `AGENTS.md` via `@AGENTS.md` and adds only Claude Code-specific notes
- [`.claude/skills/`](.claude/skills) and [`.agents/skills/`](.agents/skills): the same workflow skills,
  mirrored byte-for-byte for Claude Code/OpenCode and Codex:
  - **Delivery workflow:** `work-ticket` (issue → tests → implementation → verification →
    fresh-context `pre-pr-review` → PR evidence), `pre-pr-review` (fresh-context Standards + Spec review
    with head-bound PASS marker), `spec-to-tickets` (settled PRD → GitHub epic + child issues with binary
    acceptance criteria and blocking edges), `retro-lesson` (turn a repeated failure into a durable
    check/test in `docs/agents/lessons.json`)
  - **Specialists:** `backfill`, `build`, `codebase-audit`, `codebase-cleanup`, `commit`,
    `performance-check`, `refactor-hunt`
  - **Legal/privacy:** `legal-audit`, `legal-draft`, `legal-review` (see [`docs/legal/README.md`](docs/legal/README.md))
- [`docs/agents/README.md`](docs/agents/README.md): workflow overview, `docs/agents/templates/` (issue,
  epic/PRD, PR body, research brief), lessons registry, tracker/triage/domain conventions and runbook index
- [`docs/legal/README.md`](docs/legal/README.md): no-visitor-data legal baseline, compliance register,
  processors/storage inventories, open questions; published at `/privacy`

`work-ticket` is a drive: invoking it grants explicit permission to commit, push and open/update the PR
for that ticket (never merge, tag or push to `master`). When a project convention changes, update
`AGENTS.md` (and this file if it is contributor-facing). When you add or edit a skill, edit
`.claude/skills/`, update the skill list in `AGENTS.md`/`CLAUDE.md` and copy the tree to `.agents/skills/`
(`cp -a .claude/skills/. .agents/skills/`); `bun run tools:check` (also in CI) verifies skill parity,
frontmatter, required agent docs/templates, lessons registry refs, the legal audit (storage/processors/page
sync) and local links, and `bun test tools/` runs the guard validators' unit tests. Never paste
`.env`/`.dev.vars` values, tokens or credentials into prompts, issues or PRs.

Any change that adds personal data, accounts/auth, cookies or browser storage, a third-party
script/API/processor, an environment key, uploads, tracking, user content or legal copy runs
`legal-review` and updates `docs/legal/**` and `apps/web/src/pages/privacy.astro` in the same change;
`bun run tools:legal` (or `bun run tools:check`) enforces the inventory/processor/page sync.

## Project Docs

- [`CODEMAP.md`](CODEMAP.md): full file-level reference map
- [`apps/api/README.md`](apps/api/README.md): API setup, routes, and migration workflow
- [`apps/web/README.md`](apps/web/README.md): frontend setup and pages
- [`data-engine/README.md`](data-engine/README.md): ETL jobs and worker schedule
- [`docs/data-sources.md`](docs/data-sources.md): where the data comes from and what each era has
- [`docs/data-pipeline.md`](docs/data-pipeline.md): every job, backfill and the race-weekend schedule
- [`docs/deployment.md`](docs/deployment.md): hosting, environment variables and free-tier limits
- [`docs/legal/README.md`](docs/legal/README.md): legal-lite system, privacy page and compliance register

## Community

- [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md): expected behaviour in issues, PRs and discussions
- [`SECURITY.md`](SECURITY.md): report vulnerabilities privately, never in a public issue
- Issues use the templates under [`.github/ISSUE_TEMPLATE/`](.github/ISSUE_TEMPLATE/); PRs get [`.github/pull_request_template.md`](.github/pull_request_template.md) automatically
