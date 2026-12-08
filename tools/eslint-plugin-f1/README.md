# eslint-plugin-f1

Repo-local anti-slop rules. Plain ESM, no dependencies, loaded by the API, web, and e2e
`eslint.config.js`. Vendored rather than published so a rule can change with the codebase.

| Rule | Rejects |
| --- | --- |
| `no-any-assertion` | `value as any` |
| `no-api-writes` | `db.insert/update/delete` in the read-only API |
| `no-astro-client-fetch` | `fetch()` inside an Astro `<script>` tag |
| `no-chained-type-assertions` | `value as unknown as Foo`, `value as any as Foo` |
| `no-client-island-outside-allowlist` | `client:*` on a component missing from AGENTS.md's list |
| `no-conditional-empty-object-spread` | `{ ...(condition ? {} : { key }) }` |
| `no-focused-tests` | `test.only`, `it.only`, `describe.only` |
| `no-module-mocking` | `vi.mock`, `jest.mock`, Bun `mock.module` (with an explicit `allowFiles` list) |
| `no-public-env` | `import.meta.env.PUBLIC_*` outside the owning config modules |
| `no-raw-api-fetch` | `fetch()` in the web app outside `lib/api.ts` (with an `allowFiles` list) |
| `no-schema-outside-schema-dir` | `pgTable()` outside `src/db/schema/` |
| `no-skipped-tests` | `test.skip`, `it.skip`, `describe.skip` (Playwright's conditional `test.skip(condition)` stays allowed) |

## SAFETY comments

A chained assertion is sometimes the honest option, usually at a driver or third-party boundary. Put the
invariant immediately above the statement:

```ts
// SAFETY: the @neondatabase/serverless HTTP driver exposes the same query builder
// over the same schema as node-postgres; only the transport differs.
return drizzleNodePostgres(...) as unknown as Db;
```

The comment is a review aid, not proof. Do not use it to silence a cast you have not checked.

## Adding a rule

1. Add `rules/<name>.js` exporting `{ meta, create }`.
2. Register it in `index.js`.
3. Enable it in `apps/api/eslint.config.js`, `apps/web/eslint.config.js`, and/or `apps/e2e/eslint.config.js`.
4. Add a valid/invalid case to `apps/api/tests/unit/lint/anti-slop-rules.test.ts`.

Keep syntax rules here. Rules that need the TypeScript program belong in `apps/*/eslint.typecheck.config.js`.
Rules that need query patterns, import graphs, or database catalogs belong in a structural test or script,
not this plugin.
