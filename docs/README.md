---
title: "Documentation Index"
description: "Where every tracked project doc lives, including the agent workflow, runbooks and ADRs"
order: 0
---

# Documentation

Index of tracked project documentation. In-code comments and READMEs stay the source of truth for
their area; these docs cover cross-cutting processes.

| Doc | What it covers |
| --- | --- |
| [AGENTS.md](../AGENTS.md) | Shared guide for all coding agents: commands, architecture, constraints, prediction-model rules |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | Contributor workflow, conventions, quality checks, CI |
| [CONTEXT.md](../CONTEXT.md) | Domain glossary and vocabulary |
| [CODEMAP.md](../CODEMAP.md) | Complete file-level reference map |
| [docs/agents/README.md](agents/README.md) | Agent workflow, skills, templates, lessons registry |
| [docs/legal/README.md](legal/README.md) | Legal/privacy baseline, compliance register, processors/storage inventories, open questions |
| [docs/runbooks/README.md](runbooks/README.md) | Operational runbook index and template |
| [docs/legal/](legal/README.md) | Published privacy page and tracked legal system |
| [docs/adr/](adr/) | Architecture decision records |
| [docs/architecture.md](architecture.md) | Monorepo layout and how the layers connect |
| [docs/data-pipeline.md](data-pipeline.md) | ETL jobs, OpenF1/Jolpica ingest, worker schedule, race status flow |
| [docs/data-sources.md](data-sources.md) | Where every number comes from and how sources are credited |
| [docs/database-schema.md](database-schema.md) | Every table, column, constraint and convention |
| [docs/prediction-model.md](prediction-model.md) | GP and sprint models, features, importances, backtests |
| [docs/api-reference.md](api-reference.md) | All endpoints, query params and response shapes |
| [docs/frontend.md](frontend.md) | Astro SSR app, routes, server-only data-fetch rule, styling |
| [docs/testing.md](testing.md) | The test suites, fixtures, coverage floors and CI jobs |
| [docs/deployment.md](deployment.md) | Cloudflare Pages/Workers, Render worker, Neon and environment variables |
| [docs/slop-detection.md](slop-detection.md) | The anti-slop ladder: lint rules, structural checks, behavior tests, judgment |
| [docs/plans/intelligence-platform-roadmap.md](plans/intelligence-platform-roadmap.md) | Roadmap and free-tier budget rules (Neon, Render, OpenF1) |
| [docs/plans/architecture-deepening.md](plans/architecture-deepening.md) | Architecture review plan and deepening candidates |

## Keeping docs healthy

- Prefer updating an existing doc over creating a new one; avoid duplicate sources of truth.
- New decisions that are hard to reverse, surprising or a real trade-off get an ADR in
  [`docs/adr/`](adr/) (next number, context/decision/consequences/alternatives).
- New operational procedures get a short runbook linked from
  [`docs/runbooks/README.md`](runbooks/README.md).
- `link-check.yml` runs lychee over Markdown docs on changes; `bun run tools:check` validates
  docs frontmatter, CODEMAP coverage and the local links in the docs/agent/runbook indexes.
