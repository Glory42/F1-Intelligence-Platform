# Agentic development system

F1 Intelligence Platform is maintained by a solo developer using several coding agents (Claude
Code, OpenCode, Codex, T3 Code). Before this change, the repo had strong deterministic guardrails
(`AGENTS.md`, `CONTEXT.md`, ADRs, mirrored skills, ESLint anti-slop rules, repo tools and CI) but
no shared end-to-end workflow connecting an issue, implementation, fresh-context review, PR
evidence and durable lessons. Each agent session improvised the process, reviewers were not
independent, and recurring lessons lived only in prose.

## Decision

Adopt a provider-agnostic agentic development workflow layered on the existing conventions and
GitHub Issues:

- **Workflow skills** (mirrored `.claude/skills` → `.agents/skills`):
  - `work-ticket` — drives a GitHub issue end-to-end: read issue/epic/ADRs and domain vocabulary,
    TDD at a transport seam, implement, verify, run fresh-context `pre-pr-review`, commit/push and
    open/update one PR with evidence and an issue link. Stops only on real blockers (missing
    decision or data/free-tier/model fact, a secret, scope/dependency change, irreversible data
    risk such as a destructive migration or a Neon write, red gate, no fresh reviewer).
    Invoking it grants explicit permission to commit, push and open/update the PR for that
    ticket (still never merge or push to `master` unless explicitly asked).
  - `pre-pr-review` — fresh-context two-axis review (Standards and Spec) with `file:line` +
    proof findings, no edits during review, and a head-bound
    `<!-- pre-pr-review: PASS sha=<head> -->` marker written to the PR body only when both axes
    pass. Any new commit invalidates it.
  - `spec-to-tickets` — converts settled PRDs/decisions into a GitHub epic plus tracer-bullet child
    issues with binary acceptance criteria, test seams, native blocking edges, labels and a
    data/free-tier/model checklist; shows the split before publishing.
  - `retro-lesson` — captures durable lessons at the highest level (design/API, then lint/tool/test,
    docs last) in `docs/agents/lessons.json`, requiring a real check/test reference as detection.
  - Existing specialist skills (`backfill`, `build`, `codebase-audit`, `codebase-cleanup`, `commit`,
    `performance-check`, `refactor-hunt`) remain the specialist layer.
- **Tracked templates and docs:** `docs/agents/templates/{issue,epic-prd,pr-body,research-brief}.md`,
  `docs/agents/README.md`, `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`,
  `docs/agents/domain.md`, `docs/README.md`, `docs/runbooks/README.md` + `_TEMPLATE.md`, updated
  `.github/pull_request_template.md` (evidence, verification including `bun run tools:check`,
  database, data/free-tier/model impact, pre-PR review marker, risk/runbook impact).
- **Lessons registry with deterministic check:** `docs/agents/lessons.json` seeded with existing
  repo lessons whose `detection` points at real checks or tests (TCP driver ban, read-only API,
  schema location, Astro server-side fetch, Neon isolation, free-tier config, skills mirror,
  FK indexes, migration guard, OpenAPI diff, prediction weights/manifest, ETL idempotency, query
  budgets, commit format).
- **Agent audit:** added to `tools/check-repo` (`bun run tools:check`, plus a `tools` test suite run
  by `bun test tools/` in CI). It validates SKILL.md frontmatter, that every skill is documented in
  `AGENTS.md`/`CLAUDE.md`, required agent docs/templates/runbook files exist, lessons registry
  entries have unique IDs/required fields and existing detection paths, and local Markdown links in
  `docs/README.md`, `docs/agents/README.md` and `docs/runbooks/README.md` resolve.
- **Safety rules:** never read `.env`/`.dev.vars`/tokens/`PROD_DATABASE_URL` values or production
  logs; never paste secrets into prompts, issues, commits or PRs; no bot/agent comments on
  issues/PRs (evidence goes in the PR body); no force-push or merge to `master` unless explicitly
  asked; tests, local dev and backfills never touch Neon; data-source, free-tier and
  prediction-model facts are never invented (stop and ask/propose); UI changes carry
  375px/1280px Markdown before/after evidence.
- **CI:** the `tools` job runs `bun run tools:check` and `bun test tools/`; the `agent-skills` job
  keeps `.claude/skills` and `.agents/skills` identical; `link-check` keeps covering `docs/**`.

The PR-body marker is currently a workflow convention enforced by the `pre-pr-review` skill and
reviewed PRs; a deterministic CI PR-body gate is a possible follow-up once the workflow is
established.

## Consequences

- Agents follow one inspectable issue→PR process across providers; fresh-context review is
  explicit rather than self-review; lessons have executable detection instead of only prose in
  `AGENTS.md`.
- Every new skill/template/lesson has mechanical checks (`bun run tools:check`), and the audit runs
  in CI for any change.
- Slight process overhead per task (ticket read, red test, fresh review, PR evidence), offset by
  fewer regressions and less ad-hoc prompting.
- GitHub Issues stays the tracker; no new external project-management or bot infrastructure is
  required.

## Alternatives considered

- **Copy Interis's entire agent system verbatim:** Interis has shared theme/contract packages and
  user-data legal obligations this repo does not have (F1 has no accounts or personal data, and no
  shared theme/contract packages), so those skills and audits were replaced by this repo's
  data/free-tier/model and schema/OpenAPI/manifest checks instead of adding inapplicable process.
  A lightweight no-data legal system is recorded separately in
  [ADR 0020](0020-lightweight-legal-compliance.md).
- **Prose in `AGENTS.md` only:** cheap but drifts, is not verifiable, and does not make pre-PR
  review independent.
- **Mandatory CI PR-body gate immediately:** would block external/human PRs and existing workflows
  before the marker convention is established; defer until the convention proves useful.
