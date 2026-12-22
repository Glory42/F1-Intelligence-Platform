import { describe, expect, it } from 'bun:test';
import { CI_SCOPES, classifyChangedFiles, type CiScope } from './classify';

const allTrue = (): Record<(typeof CI_SCOPES)[number], boolean> =>
  Object.fromEntries(CI_SCOPES.map((scope) => [scope, true]));

const scopesOf = (files: string[]): CiScope[] => {
  const result = classifyChangedFiles(files);
  return CI_SCOPES.filter((scope) => result[scope]);
};

describe('classifyChangedFiles', () => {
  it('runs web, E2E and tools for rendered docs and tools only for non-rendered docs', () => {
    expect(classifyChangedFiles(['docs/testing.md'])).toEqual({
      engine: false,
      api: false,
      web: true,
      e2e: true,
      og: false,
      skills: false,
      tools: true,
    });
    expect(scopesOf(['docs/agents/domain.md', 'docs/legal/compliance-register.md'])).toEqual([
      'tools',
    ]);
    expect(scopesOf(['docs/adr/0017-anti-slop-guardrails.md', 'docs/README.md'])).toEqual([
      'tools',
    ]);
    expect(scopesOf(['README.md', 'AGENTS.md', '.github/pull_request_template.md'])).toEqual([
      'tools',
    ]);
  });

  it('runs API, web, engine and tools for shared docs JSON fixtures', () => {
    expect(scopesOf(['docs/feature-weights.json'])).toEqual(['engine', 'api', 'web', 'tools']);
    expect(scopesOf(['docs/identity-cases.json', 'docs/championship-points.json'])).toEqual([
      'engine',
      'api',
      'web',
      'tools',
    ]);
    expect(scopesOf(['docs/agents/lessons.json', 'docs/legal/processors.json'])).toEqual([
      'tools',
    ]);
  });

  it('maps API changes to API, its type consumers, E2E and tools', () => {
    expect(classifyChangedFiles(['apps/api/src/main.ts'])).toEqual({
      engine: false,
      api: true,
      web: true,
      e2e: true,
      og: true,
      skills: false,
      tools: true,
    });
  });

  it('maps web changes to web, E2E, OG and tools', () => {
    expect(classifyChangedFiles(['apps/web/src/lib/api.ts'])).toEqual({
      engine: false,
      api: false,
      web: true,
      e2e: true,
      og: true,
      skills: false,
      tools: true,
    });
  });

  it('maps E2E and OG app changes to their own jobs plus tools', () => {
    expect(scopesOf(['apps/e2e/tests/smoke/home-hub.spec.ts'])).toEqual(['e2e', 'tools']);
    expect(scopesOf(['apps/og/src/generate.ts'])).toEqual(['og', 'tools']);
  });

  it('maps data-engine changes to engine plus tools', () => {
    expect(classifyChangedFiles(['data-engine/src/jobs/ingest_race.py'])).toEqual({
      engine: true,
      api: false,
      web: false,
      e2e: false,
      og: false,
      skills: false,
      tools: true,
    });
  });

  it('maps shared packages to every JS consumer plus tools', () => {
    expect(scopesOf(['packages/shared/src/index.ts'])).toEqual([
      'api',
      'web',
      'e2e',
      'og',
      'tools',
    ]);
  });

  it('maps tooling and skill changes to tools, with skills for the skill trees', () => {
    expect(scopesOf(['tools/bundle-budget/budget.json'])).toEqual(['api', 'web', 'tools']);
    expect(scopesOf(['tools/migration-guard/index.ts'])).toEqual(['tools']);
    expect(scopesOf(['.claude/skills/commit/SKILL.md'])).toEqual(['skills', 'tools']);
    expect(scopesOf(['.agents/skills/commit/SKILL.md'])).toEqual(['skills', 'tools']);
  });

  it('runs every linted app when the shared ESLint plugin changes', () => {
    expect(scopesOf(['tools/eslint-plugin-f1/index.js'])).toEqual(['api', 'web', 'e2e', 'tools']);
  });

  it('runs everything for root config, workflows, compose, unknown or empty changes', () => {
    for (const files of [
      ['package.json'],
      ['pnpm-lock.yaml'],
      ['pnpm-workspace.yaml'],
      ['.nvmrc'],
      ['.bun-version'],
      ['docker-compose.test.yml'],
      ['lint-staged.config.mjs'],
      ['.husky/pre-push'],
      ['.github/workflows/test.yml'],
      ['.env.example'],
      ['some-unrecognized-root-file'],
      [],
    ]) {
      expect(classifyChangedFiles(files), files.join(',')).toEqual(allTrue());
    }
  });

  it('combines multiple scopes across a PR diff', () => {
    expect(scopesOf(['apps/api/src/main.ts', 'docs/testing.md'])).toEqual([
      'api',
      'web',
      'e2e',
      'og',
      'tools',
    ]);
    expect(scopesOf(['apps/web/src/lib/api.ts', 'data-engine/src/main.py'])).toEqual([
      'engine',
      'web',
      'e2e',
      'og',
      'tools',
    ]);
  });

  it('normalizes Windows separators and leading ./', () => {
    expect(scopesOf(['apps\\api\\src\\main.ts'])).toEqual(['api', 'web', 'e2e', 'og', 'tools']);
    expect(scopesOf(['./data-engine/src/main.py'])).toEqual(['engine', 'tools']);
  });
});
