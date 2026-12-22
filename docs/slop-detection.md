---
title: "Slop detection"
description: "The lint gate, its structural and behavioral checks, and what still needs review"
order: 8
---

# Detecting slop beyond the lint gate

The fast and type-aware ESLint passes cover patterns that can be recognized from one file's syntax or
types. Everything else needs a different detector. This is the ladder, from cheapest/most deterministic
to most judgment-heavy.

## Coverage boundary

The code gate covers `apps/api`, `apps/web`, and `apps/e2e`. The data engine is Python and is covered by
`ruff`, `mypy`, and `pytest`; ESLint should not pretend to judge it. Prose in `docs/` is not linted for
style.

## 1. Deterministic syntax and types — already in the repo

- `pnpm lint`: the rules in `tools/eslint-plugin-f1/` plus the normal ESLint config. Runs on commit
  (lint-staged) and in CI.
- `pnpm lint:types`: floating/misused promises, unnecessary assertions, object-literal assertions.
  CI and pre-push, because it builds the TypeScript program.
- `pnpm typecheck`: `tsc` for the API and e2e, `astro check` for the web app.

The custom rules also cover repo conventions that are one file's syntax: `no-api-writes` (the API is
read-only), `no-schema-outside-schema-dir` (`pgTable()` only in `src/db/schema/`), and closed allowlists
for client islands (`no-client-island-outside-allowlist`), raw `fetch` (`no-raw-api-fetch`), and
`PUBLIC_*` env reads (`no-public-env`).

If a pattern can be stated as "this AST shape is wrong", it belongs here.

## 2. Structural checks — repository shape, not one file

These need the import graph, the route table, the database catalog, or the schema.

| Check | Signal | Where it lives |
| --- | --- | --- |
| Missing FK indexes | A foreign-key column with no leading index | `apps/api/tests/integration/schema/foreign-key-indexes.test.ts` |
| Schema drift | Entity columns with no generated migration | `db:generate` + `git diff` in CI |
| TCP driver in the API | `pg`, `postgres`, `drizzle-orm/node-postgres` import | `no-restricted-imports` in `apps/api/eslint.config.js` |
| Client data fetching | `fetch()` in `<script>` inside an `.astro` file | `f1/no-astro-client-fetch` |
| Agent-skill drift | `.claude/skills` and `.agents/skills` differ | `tools:check` (+ the CI job) |
| Undeclared query params | A page reads a param missing from `PAGE_QUERY_PARAMS` | `apps/web/tests/unit/lib/pageQuery.test.ts` |
| Undeclared route params | An API route reads a query param its factory did not declare | `apps/api/tests/unit/common/query-params.test.ts` |
| AGENTS.md truncation | The file crosses Codex's 32 KiB limit | `tools:check` |
| CODEMAP drift | A source file has no entry in `CODEMAP.md` | `tools:check` |
| Docs navigation | A doc lacks `title`/`description` or repeats an `order` | `tools:check` |
| Free-tier config | KV, cron, or `workers_dev` added to `wrangler.toml` | `tools:check` |
| Breaking API change | Removed path/operation/parameter/response vs the PR base | `tools/openapi-diff` |
| Destructive migration | `DROP`/`TRUNCATE` without `migration-guard: allow` | `tools/migration-guard` |
| Bundle growth | Worker or client JS over `tools/bundle-budget/budget.json` | `tools/bundle-budget` |
| Manifest drift | `feature-manifest.ts` differs from the shared JSON | `tools:manifest --check` |

These are good CI gates because they are binary and do not depend on taste.

## 3. External scanners — security and dependency risk

| Check | Tool | Notes |
| --- | --- | --- |
| Static analysis, injection, unsafe patterns | CodeQL (`.github/workflows/codeql.yml`) | Already wired |
| Vulnerable dependencies | `pnpm audit` (API/web CI), `pip-audit` (data-engine CI) | Report-only for high findings |
| Secrets in the working tree/history | GitHub secret scanning | Repository setting |

## 4. Behavior tests — the performance rules that lint cannot see

Some of the highest-cost slop in this repo is behavioral:

- **N+1 queries.** A rule can flag a `db.select()` inside a `map`/`for` body, but it cannot know whether
  the loop is over three rows or three hundred. `tests/integration/query-counts` counts every driver
  request around each endpoint and fails when a route adds a query.
- **Unbounded lists.** `tests/integration/payload-budgets` asserts each response stays under the byte
  budget, which also catches a list that stopped being bounded.
- **Writes on GET.** The API is read-only by design; a test that snapshots row counts around public GETs
  would catch the first exception.
- **Broad cache invalidation / stale caches.** `tests/integration/edge-cache` and `snapshot-store` cover
  the cache keys and invalidation paths.
- **Route cache policy.** `apps/api/tests/integration/route` asserts Cache-Control comes from the data's
  own season/status, never the client's `?year=`.

These tests are slower than lint, so they belong in CI, not pre-commit.

## 5. Test quality — the tests themselves are code

- `f1/no-focused-tests` and `f1/no-skipped-tests` keep `.only` and disabled tests out.
- The RuleTester cases in `apps/api/tests/unit/lint` and `apps/web/tests/unit/lint` prove each custom
  rule reports what it claims.
- The module-mock allowlist keeps a test from replacing a whole import graph without a deliberate entry.
- Coverage percentage is a weak signal here; it rewards mock-heavy tests. A mutation-testing pass on the
  prediction pipeline would be the next mechanical measure, run nightly rather than on every PR.

## 6. Judgment — architecture fit, wrong abstractions, lying comments

No reliable deterministic detector exists for:

- a helper that is only used once and adds nothing;
- an abstraction that solves a problem the codebase already solved elsewhere;
- a comment that restates the next line or is no longer true;
- defensive checks for inputs that cannot occur;
- a function whose name (`data`, `result`, `temp`) hides what it does.

Use the existing `performance-check`, `codebase-audit` and `refactor-hunt` skills on the diff, or a short
LLM review prompt:

1. Can every new function be explained in one sentence, and is it called?
2. Does this duplicate an existing helper in `apps/api/src/common` or `apps/web/src/lib`?
3. Are errors swallowed, or only logged where the caller cannot see them?
4. Does a GET write, a loop query, or a list return an unbounded result?
5. Does the test assert behavior, or just that a mock was called?
6. Is the new column indexed, the new route cached, the new page's data fetched server-side?

Treat the answers as review comments, not build failures.

## Adopting a noisy rule without stopping the team

ESLint 10 bulk suppressions are the baseline mechanism:

```bash
cd apps/api   # or apps/web
pnpm exec eslint . --suppress-all          # write the current findings to eslint-suppressions.json
pnpm exec eslint . --prune-suppressions    # drop entries that no longer occur
```

Commit the suppressions file, gate the rule as `error`, and remove suppressions as the cleanup lands.
This blocks new violations without pretending the legacy ones are fixed.

## Accepted residue in this repo

- **Module mocks.** The web loader tests deliberately mock `lib/api`: they exercise the loader's shape
  and fallbacks without a server. Those four files are allowlisted; a new mock fails lint.
- **`as unknown as` at the dev-runtime boundary.** `loadGlobalSearch` reads globals that
  `@astrojs/react` injects in development. It carries a `SAFETY` comment; the assertion is not a way to
  skip type checking elsewhere.
- **Non-null assertions in test doubles.** E2E fixtures and unit-test fixture indexing are exempt. They
  build only the fields under test; production code has no such excuse.

## What not to do

- Do not hard-block metrics like function length or duplication on day one; baseline them and ratchet.
- Do not enable a rule that produces hundreds of false positives; it will be disabled inline and stop
  meaning anything.
- Do not treat a passing scan as correctness. Type checking, tests, and review still carry the real
  guarantees.
- Do not use an LLM as a gate. Use it to find candidates; keep the deterministic gate for what can be
  proven.
