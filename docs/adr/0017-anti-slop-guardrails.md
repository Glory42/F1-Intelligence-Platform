# Anti-slop guardrails are lint rules, not review folklore

AI agents produce code that compiles, passes the happy-path tests, and still costs the next reader
time: type assertions that launder evidence, promises that are never awaited, conditional spreads that
hide an object's shape, focused tests that silently shrink a suite. Review alone does not scale to that
volume, and the patterns are specific enough to check mechanically.

The repo already had strict TypeScript, tiered `max-lines` budgets, and the data-engine's `ruff`/`mypy`
gate. Those catch size, architecture and Python syntax, not low-evidence code. This ADR records the
smaller version of X's "anti-slop" idea for F1 Intelligence.

## Decision

Two ESLint passes, split by cost.

**Fast syntax pass — `bun run lint`, lint-staged, CI.** A dependency-free repo-local plugin at
`tools/eslint-plugin-f1/` adds:

- `no-any-assertion` — rejects `as any`, including lines that already disable
  `@typescript-eslint/no-explicit-any`.
- `no-chained-type-assertions` — rejects `as unknown as Foo`. A genuinely safe conversion needs a
  `// SAFETY: <why>` comment immediately above the statement, which keeps the exception visible in
  review.
- `no-conditional-empty-object-spread` — rejects `...(condition ? {} : { key })`. Plain
  `...(condition && { key })` remains allowed: it is idiomatic and the key stays visible.
- `no-astro-client-fetch` — rejects `fetch()` inside an Astro `<script>` tag. Page data is fetched in
  frontmatter; the sanctioned client-side islands (`GlobalSearch`, `DriverCompareTool`,
  `TeamCompareTool`) are `.tsx` and stay in the documented exception.
- `no-focused-tests` / `no-skipped-tests` — reject `.only` and disabled tests. Playwright's runtime
  browser guard, `test.skip(condition)`, stays allowed because it is not a disabled test.
- `no-module-mocking` — rejects `vi.mock`, `jest.mock`, and Bun `mock.module` unless the file is in the
  app's explicit `allowFiles` list. The four loader tests that deliberately mock `lib/api` are
  allowlisted; a new mock needs a deliberate entry.

The same pass enables `@typescript-eslint/no-non-null-assertion` for production code. Tests and
`drizzle.config.ts` are exempt: fixture indexing and drizzle-kit's shell-provided URL do not need
production's evidence standard. It also turns on core `no-console` (allowing `console.error`, the
structured-logging path) and `no-restricted-imports` for `pg`, `postgres`, `drizzle-orm/node-postgres`
and `drizzle-orm/postgres-js`, which enforces the Workers-no-TCP constraint at the import site.

**Type-aware pass — `bun run lint:types`, CI and pre-push.** `apps/*/eslint.typecheck.config.js`
enables the rules that need the TypeScript program: no floating promises, no misused promises (async
handlers passed to void props), no unnecessary type assertions, no awaited non-promises, and no
object-literal assertions. It takes longer because it builds the program, so it does not run on commit.

The two passes are wired into the API, web, and e2e packages' existing ESLint setup rather than a second
linter. The plugin is vendored, not an npm dependency, so a rule can change with the codebase.

## What is deliberately not automated

- **`unknown` parameters and `Record<string, unknown>` at JSON boundaries.** These are correct input
  types at an I/O edge. A blanket ban would push authors to lie about the input.
- **Semantic performance and security slop.** N+1 queries, writes on GET, broad cache invalidation and
  auth coverage need graph, database, or intent context. They stay in the `performance-check`,
  `codebase-audit` and review workflows. The foreign-key index coverage test is the first structural
  check; the query-count and payload-budget integration tests already cover the hot paths.
- **Comments explaining what code does.** Too subjective for a deterministic rule; the review checklist
  in `docs/slop-detection.md` covers it.
- **Python.** `ruff` and `mypy` already gate the data engine; job-level rules (idempotency, no `sleep`)
  are review and test concerns, not a second linter.

## Consequences

- New code cannot introduce the fast patterns or the type-aware promise/assertion patterns. The
  violations that existed when the gate landed were fixed, not baselined.
- A `SAFETY:` comment records an invariant; it does not prove one. Review still has to read it.
- The type-aware pass adds a few minutes to each CI job and the pre-push hook. That is the price of
  checking evidence instead of syntax.
- Rules live in this repo and are expected to change as the codebase does. Adding a rule means adding a
  RuleTester case, not just a config line.
