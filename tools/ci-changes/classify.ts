export const CI_SCOPES = ['engine', 'api', 'web', 'e2e', 'og', 'skills', 'tools'] as const;

export type CiScope = (typeof CI_SCOPES)[number];
export type CiScopeMap = Record<CiScope, boolean>;

const SHARED_ROOT_PATTERNS: RegExp[] = [
  /^package\.json$/,
  /^pnpm-lock\.yaml$/,
  /^pnpm-workspace\.yaml$/,
  /^\.nvmrc$/,
  /^\.npmrc$/,
  /^\.bun-version$/,
  /^docker-compose[^/]*\.ya?ml$/,
  /^lint-staged\.config\.mjs$/,
  /^\.husky\//,
  /^\.github\/workflows\//,
];

const allScopes = (): CiScopeMap =>
  Object.fromEntries(CI_SCOPES.map((scope) => [scope, true])) as CiScopeMap;

const selectedScopes = (scopes: Set<CiScope>): CiScopeMap =>
  Object.fromEntries(CI_SCOPES.map((scope) => [scope, scopes.has(scope)])) as CiScopeMap;

const add = (scopes: Set<CiScope>, ...next: CiScope[]): void => {
  for (const scope of next) scopes.add(scope);
};

const NON_WEB_DOC_PREFIXES = [
  'docs/adr/',
  'docs/plans/',
  'docs/agents/',
  'docs/runbooks/',
  'docs/legal/',
];

// Fail-safe: unknown/root changes run every scope; docs render on the web
// (markdown) and feed API/web/engine test fixtures (JSON).
export const classifyChangedFiles = (files: readonly string[]): CiScopeMap => {
  if (files.length === 0) return allScopes();

  const scopes = new Set<CiScope>();

  for (const rawFile of files) {
    const file = rawFile.replaceAll('\\', '/').replace(/^\.\//, '');

    if (SHARED_ROOT_PATTERNS.some((pattern) => pattern.test(file))) {
      return allScopes();
    }

    if (file.startsWith('apps/api/')) {
      // Web re-exports API types; OG maps @/* into apps/web/src.
      add(scopes, 'api', 'web', 'e2e', 'og', 'tools');
      continue;
    }
    if (file.startsWith('apps/web/')) {
      // E2E fixtures import web types; apps/og maps @/* into apps/web/src.
      add(scopes, 'web', 'e2e', 'og', 'tools');
      continue;
    }
    if (file.startsWith('apps/e2e/')) {
      add(scopes, 'e2e', 'tools');
      continue;
    }
    if (file.startsWith('apps/og/')) {
      add(scopes, 'og', 'tools');
      continue;
    }
    if (file.startsWith('packages/')) {
      add(scopes, 'api', 'web', 'e2e', 'og', 'tools');
      continue;
    }
    if (file.startsWith('data-engine/')) {
      add(scopes, 'engine', 'tools');
      continue;
    }
    if (file.startsWith('tools/eslint-plugin-f1/')) {
      // All three linted apps load this plugin in their ESLint configs.
      add(scopes, 'api', 'web', 'e2e', 'tools');
      continue;
    }
    if (file.startsWith('tools/bundle-budget/')) {
      add(scopes, 'api', 'web', 'tools');
      continue;
    }
    if (file.startsWith('tools/')) {
      add(scopes, 'tools');
      continue;
    }
    if (file.startsWith('.claude/') || file.startsWith('.agents/')) {
      add(scopes, 'skills', 'tools');
      continue;
    }
    if (file.startsWith('docs/')) {
      if (file === 'docs/README.md' || NON_WEB_DOC_PREFIXES.some((prefix) => file.startsWith(prefix))) {
        add(scopes, 'tools');
        continue;
      }
      if (file.endsWith('.json')) {
        add(scopes, 'api', 'web', 'engine', 'tools');
        continue;
      }
      add(scopes, 'web', 'e2e', 'tools');
      continue;
    }
    if (file.startsWith('.github/')) {
      add(scopes, 'tools');
      continue;
    }
    if (file.toLowerCase().endsWith('.md')) {
      add(scopes, 'tools');
      continue;
    }

    // Unrecognized root-level/config change: run everything rather than risk
    // skipping an affected app.
    return allScopes();
  }

  return selectedScopes(scopes);
};
