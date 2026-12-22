# Runbooks

Operational and process runbooks for F1 Intelligence Platform. Keep them short, current and
actionable; link instead of duplicating long deployment/data docs.

| Runbook | Covers |
| --- | --- |
| [Deploy and rollback](../deployment.md) | Cloudflare Pages/Workers, Render worker, Neon, R2, environment variables, deploy flow |
| [Data pipeline and backfills](../data-pipeline.md) | Job list, race-weekend schedule, local commands, backfills, idempotency |
| [Prediction model](../prediction-model.md) | Features, weights, backtest workflow, refit procedure |
| [Testing](../testing.md) | Test suites, fixtures, local Postgres, coverage floors, CI jobs |
| [Issue tracker and wayfinding](../agents/issue-tracker.md) | GitHub Issues workflow (`gh` CLI, labels, epics, blocking edges) |
| [Domain docs and ADRs](../agents/domain.md) | Reading order and ADR process |
| [Agent workflow](../agents/README.md) | Skills, templates, lessons registry, deterministic checks |
| [Legal/compliance system](../legal/README.md) | Privacy baseline, register, processors/storage inventories, privacy page guard |
| [Data request / incident](../legal/runbook-data-requests.md) | Privacy requests, leaks and future personal-data steps |

## Adding a runbook

1. Copy [`_TEMPLATE.md`](_TEMPLATE.md) to `docs/runbooks/<slug>.md`.
2. Fill it with verified facts and commands (never secrets, `.env` values or production data).
3. Link it in the table above and mention it from the relevant PR/skill.
4. Update `docs/README.md` if it is a major new area.
