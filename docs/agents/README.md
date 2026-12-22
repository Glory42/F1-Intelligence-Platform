# Agents

Shared agent layer for everyone working on F1 Intelligence Platform. It is provider-agnostic:
Claude Code, OpenCode, Codex and T3 Code read the same files.

| Path | What it is |
| --- | --- |
| `.claude/skills/` + `.agents/skills/` | Mirrored workflow skills — `work-ticket`, `spec-to-tickets`, `pre-pr-review`, `retro-lesson`, `legal-audit`, `legal-draft`, `legal-review`, `backfill`, `build`, `codebase-audit`, `codebase-cleanup`, `commit`, `performance-check`, `refactor-hunt` |
| `docs/agents/templates/` | Issue, epic/PRD, PR body and research-brief templates |
| `docs/agents/lessons.json` | Durable lessons; every entry needs a real check or test reference |
| `docs/agents/issue-tracker.md` | GitHub Issues conventions (`gh` CLI, labels, sub-issues, blocking edges) |
| `docs/agents/triage-labels.md` | Canonical triage labels |
| `docs/agents/domain.md` | Domain docs / ADR reading order and file structure |
| `docs/slop-detection.md` | Anti-slop coverage and where judgement is still needed |
| `docs/legal/README.md` | Legal/privacy baseline, register, processors/storage inventories, open questions, data-request runbook |
| `docs/runbooks/README.md` | Operational runbook index and template |

## Workflow

```
GitHub issue → work-ticket → tests + implementation → verification
→ fresh-context pre-pr-review → PR with evidence + head-bound marker
→ retro-lesson (when a lesson qualifies)
```

- **Start with the issue.** Read the issue, parent epic, blockers, `AGENTS.md`,
  `CONTEXT.md` and relevant ADRs before editing. Missing decision or data/free-tier/model fact
  = stop and ask/propose, don't invent.
- **TDD at a transport seam.** Write a failing API integration / rendered web (higher seam via
  loader or jsdom) / pytest (fake DB or in-memory `RaceHistory`) / e2e smoke / tool test first,
  then implement. No placeholder/TODO, skipped tests, debug logs or weakened assertions.
- **Run the real gates.** Use `bun run tools:check` plus the app-specific checks listed in
  `AGENTS.md`/`CONTRIBUTING.md` (see `.github/workflows/test.yml` for what CI runs). Record the
  commands actually run in the PR body.
- **Data, free-tier and model rules are part of definition of done.** Any ETL/ingest/backfill,
  data-source, schema/migration, caching/free-tier, prediction-model or feature-manifest change
  stays inside the critical constraints in `AGENTS.md`, keeps ETL writes idempotent, keeps every
  feature computable only from earlier races, validates model changes with the local backtest
  snapshot before refit, and updates the affected docs (`docs/feature-weights.json`,
  `docs/models.json`, manifest, `docs/api-reference.md`, `CODEMAP.md`, ADRs) in the same PR.
- **Legal/privacy is part of definition of done.** Any change adding personal
  data, accounts/auth, cookies or browser storage, a third-party
  script/API/processor or env key, uploads, tracking, user content or legal copy
  goes through `legal-review` and updates `docs/legal/compliance-register.md`,
  the inventories, `open-questions.md` and the published privacy page
  (`apps/web/src/pages/privacy.astro`) in the same PR (`bun run tools:legal`
  enforces the mechanics). The baseline is a no-visitor-data site — keep it
  honest, never invent compliance claims.
- **Fresh-context pre-PR review.** Use a subagent/separate session that did not write the diff;
  both Standards and Spec must PASS, then add the
  `<!-- pre-pr-review: PASS sha=<head> -->` marker to the PR body. Any new commit invalidates it.
  Never fake a review you did not run.
- **Lessons at the highest level.** When a repeated mistake/escaped bug needs a durable fix, add
  a check/test first and record it in `docs/agents/lessons.json` via `retro-lesson`; run
  `bun run tools:check`.
- **No secrets or production data.** Never read `.env`, `.dev.vars`, tokens, `PROD_DATABASE_URL`
  values or production logs; never paste credentials into prompts, issues, commits or PRs.
  Tests, scripts and local dev never touch Neon. No bot/agent comments on issues/PRs; put
  evidence in the PR body.

## Deterministic checks

- `bun run tools:check` — validates skills (frontmatter + documented in `AGENTS.md`/`CLAUDE.md`),
  required agent docs/templates/runbooks, `docs/agents/lessons.json` (unique IDs, fields,
  detection refs that exist), local Markdown links in the docs/agent/runbook indexes, the legal
  audit (controller, privacy page, register, processors/env-key mapping, storage inventory vs
  scanned web storage), plus the existing repo guards (`AGENTS.md` size, skills parity, docs
  frontmatter, CODEMAP coverage, free-tier config, tests never point at Neon). The `tools` CI job
  runs it.
- `bun run tools:legal` — the legal/privacy guard on its own (also inside `tools:check`).
- `bun test tools/` — unit tests for the repo-guard validators, including agent-system and legal
  audits.
- `bun run tools:manifest --check`, `tools:openapi-diff`, `tools:migration-guard`,
  `tools:bundle-budget` — model, API-surface, schema and bundle gates.

When a repo convention changes, update `AGENTS.md` (and `CONTRIBUTING.md` if contributor-facing),
the relevant skill, and any template/check in the same change. When you edit a skill, edit
`.claude/skills/` and copy the tree to `.agents/skills/`.
