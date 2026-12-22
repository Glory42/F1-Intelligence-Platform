# tools/

Checked-in, dependency-light tooling shared by the whole repo. Each tool is a plain Bun script (or, for
`eslint-plugin-f1`, a vendored ESLint plugin) with no install step: run it from the repo root.

## Boundary

| Location | Belongs there |
| --- | --- |
| `tools/` | Cross-app guards, generators, and dev tooling that runs without a database |
| `apps/*/scripts/` | CLIs that belong to one app (migrations, OpenAPI, coverage) |
| `data-engine/scripts/` | Python data operations and backfills |
| `tests/` | Behavior: anything that needs a DB, fixtures, or a browser |

A tool must be deterministic, runnable on a laptop with no services, and useful in CI. If a check can be
expressed as one file's syntax, put it in `eslint-plugin-f1` instead.

## Tools

| Command | What it does |
| --- | --- |
| `bun run tools:check` | Repo guards: `AGENTS.md` stays under 32 KiB, only pnpm owns the lockfile (no `bun.lock`), the two skill trees match, the agent audit passes (skills valid + listed in `AGENTS.md`/`CLAUDE.md`, required `docs/agents/` and `docs/runbooks/` files exist, `docs/agents/lessons.json` is healthy with existing detection refs, local links in the docs/agent/runbook indexes resolve), the legal audit passes (privacy page, controller, compliance register, processors/env-key mapping, storage inventory vs scanned browser storage, footer `/privacy` link), `docs/` frontmatter has a unique `order`, every source file appears in `CODEMAP.md`, the Worker config keeps the free-tier rules (no KV, no cron, custom domain only), and tests never point at Neon. |
| `bun run tools:legal` | Legal/privacy guard alone: required `docs/legal/**` files, controller fields, register headings + `Last reviewed`, env-key coverage in `processors.json`, processor mentions in the register/page, cookie/storage-key disclosure and type parity with scanned web storage, footer privacy link, no placeholder markers. |
| `bun test tools/` | Unit tests for the repo-guard validators, including the agent-system and legal audits (`tools/check-repo/agent-audit.test.ts`, `tools/check-repo/legal-audit.test.ts`). |
| `bun run tools:manifest` | Regenerates the data block in `apps/api/src/common/feature-manifest.ts` from `docs/feature-weights.json` and `docs/models.json`. `--check` fails instead of writing; CI uses it. |
| `bun run tools:openapi-diff --base <ref>` | Fails when `apps/api/openapi.json` changed in a breaking way against `<ref>`: removed path/operation/parameter/response, a parameter that became required, a narrowed enum, a renamed operation. |
| `bun run tools:migration-guard --base <ref>` | Fails on `DROP`/`TRUNCATE` in migrations changed since `<ref>`. A file may opt in with `-- migration-guard: allow <reason>`. |
| `bun run tools:bundle-budget --api-dir <dir>` | Gzips the Worker output and fails over `budget.json`'s limit. `--web-dir apps/web/dist` does the same for the client JS (skipping the server `_worker.js`). |
| `bun run tools:commit-msg <file>` | Validates a commit message: conventional type/scope, lowercase imperative subject, no `Co-Authored-By`/`Claude-Session` trailers. Wired into `.husky/commit-msg`. |
| `bun run lint` | The fast ESLint pass, including `eslint-plugin-f1`'s rules. |

## eslint-plugin-f1

Repo-local anti-slop rules. Syntax-only checks stay here; anything needing the TypeScript program lives
in `apps/*/eslint.typecheck.config.js`, and anything needing the import graph, database, or repository
shape lives in `tools/check-repo` or a test. Adding a rule: see `eslint-plugin-f1/README.md`.

## CI

`.github/workflows/test.yml` runs `tools` as its own job (`tools:check`, `bun test tools/`,
`tools:manifest --check`, `openapi-diff`, `migration-guard`) and calls `bundle-budget` from the API and web
jobs. The checks are binary on purpose: a failure is a finding, not a warning to suppress.
