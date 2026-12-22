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

/**
 * Fail-safe classification: unknown/root-level changes trigger every scope so
 * we never skip checks that might be affected. Docs drive the repo guards
 * (frontmatter, legal audit, feature manifest), so they only need tools.
 */
export const classifyChangedFiles = (files: readonly string[]): CiScopeMap => {
  if (files.length === 0) return allScopes();

  const scopes = new Set<CiScope>();

  for (const rawFile of files) {
    const file = rawFile.replaceAll('\\', '/').replace(/^\.\//, '');

    if (SHARED_ROOT_PATTERNS.some((pattern) => pattern.test(file))) {
      return allScopes();
    }

    if (file.startsWith('apps/api/')) {
      add(scopes, 'api', 'e2e', 'tools');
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
    if (file.startsWith('tools/')) {
      add(scopes, 'tools');
      continue;
    }
    if (file.startsWith('.claude/') || file.startsWith('.agents/')) {
      add(scopes, 'skills', 'tools');
      continue;
    }
    if (file.startsWith('docs/')) {
      add(scopes, 'tools');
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
