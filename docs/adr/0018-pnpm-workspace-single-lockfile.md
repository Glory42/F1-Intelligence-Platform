# pnpm owns the workspace lockfile; Bun remains the runtime

The four JS packages (`apps/api`, `apps/web`, `apps/e2e`, `apps/og`) and the root tooling moved from
separate `bun.lock` files (one per app plus the root) to one pnpm workspace:
`pnpm-workspace.yaml` covers `apps/*` and `packages/*`, sets `nodeLinker: hoisted`, pins shared dev
dependency versions in a `catalog:`, and allowlists the lifecycle build scripts (`allowBuilds`). There
is one root `pnpm-lock.yaml`; root scripts orchestrate apps with `pnpm --filter`.

Bun stays the runtime: `bun test`, the repo tooling in `tools/`, the OG renderer and app scripts still
run on Bun. pnpm only owns dependency installation and the lockfile. `packages/` is reserved for
platform-neutral shared packages (`@f1/*`) and stays empty until a second app needs real shared code;
it is not a placeholder for a mobile app.

## Consequences

- Never run `bun install`/`bun add`; CI and `tools:check` fail if a `bun.lock` is committed.
- `apps/api`, `apps/web` and `apps/e2e` share TypeScript 6 through the catalog (matching the hoisted
  `typescript-eslint` resolution); `apps/og` keeps its own TypeScript 7.
- Node 26 (`.nvmrc`) and pnpm 12.16.1 (root `packageManager`) are pinned for CI and Cloudflare builds.
- Cloudflare builds keep their app root directories (`apps/api`, `apps/web`) and run the workspace
  install from the repo root (`cd ../.. && HUSKY=0 pnpm install --frozen-lockfile ...`); the exact
  build commands are in `docs/deployment.md`. This supersedes the "no workspaces" note in ADR 0001.
