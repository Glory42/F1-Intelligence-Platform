import { RuleTester } from 'eslint';
import tsParser from '@typescript-eslint/parser';
import { parseForESLint } from 'astro-eslint-parser';
import { describe, expect, it } from 'vitest';
import plugin from '../../../../../tools/eslint-plugin-f1/index.js';

type TestableRule = Parameters<RuleTester['run']>[1];

const ruleFor = (name: keyof typeof plugin.rules): TestableRule =>
  plugin.rules[name] as unknown as TestableRule;

const tsTester = new RuleTester({
  languageOptions: { parser: tsParser, ecmaVersion: 2022, sourceType: 'module' },
});

const astroTester = new RuleTester({
  languageOptions: {
    parser: { parseForESLint },
    ecmaVersion: 2022,
    sourceType: 'module',
  },
});

const FETCH_ALLOW_FILES = ['src/lib/api.ts', 'src/features/circuits/weather.ts'];

// RuleTester throws on the first failure, so plain describe/it keeps each rule's
// result visible in Vitest's report.
describe('no-raw-api-fetch', () => {
  it('allows the API client and listed non-API fetches, rejects the rest', () => {
    expect(() => {
      tsTester.run('no-raw-api-fetch', ruleFor('no-raw-api-fetch'), {
        valid: [
          {
            code: "const response = await fetch('/api/races');",
            filename: 'apps/web/src/lib/api.ts',
            options: [{ allowFiles: FETCH_ALLOW_FILES }],
          },
          {
            code: 'const response = await fetch(url);',
            filename: 'apps/web/src/features/circuits/weather.ts',
            options: [{ allowFiles: FETCH_ALLOW_FILES }],
          },
          { code: 'const races = await api.getRaces();', filename: 'apps/web/src/pages/races.astro' },
        ],
        invalid: [
          {
            code: "const response = await fetch('/api/races');",
            filename: 'apps/web/src/pages/races.astro',
            options: [{ allowFiles: FETCH_ALLOW_FILES }],
            errors: [{ messageId: 'rawFetch' }],
          },
          {
            code: "const response = await globalThis.fetch('/api/races');",
            filename: 'apps/web/src/features/races/loader.ts',
            options: [{ allowFiles: FETCH_ALLOW_FILES }],
            errors: [{ messageId: 'rawFetch' }],
          },
        ],
      });
    }).not.toThrow();
  });

  it('rejects a raw fetch in Astro frontmatter', () => {
    expect(() => {
      astroTester.run('no-raw-api-fetch', ruleFor('no-raw-api-fetch'), {
        valid: [],
        invalid: [
          {
            code: "---\nconst response = await fetch('/api/races');\n---\n<div>{response.status}</div>",
            filename: 'apps/web/src/pages/races.astro',
            options: [{ allowFiles: FETCH_ALLOW_FILES }],
            errors: [{ messageId: 'rawFetch' }],
          },
        ],
      });
    }).not.toThrow();
  });
});

describe('no-public-env', () => {
  it('allows the owning config modules and rejects PUBLIC_* reads elsewhere', () => {
    expect(() => {
      tsTester.run('no-public-env', ruleFor('no-public-env'), {
        valid: [
          {
            code: 'const url = import.meta.env.PUBLIC_API_URL;',
            filename: 'apps/web/src/lib/api.ts',
            options: [{ allowFiles: ['src/lib/api.ts'] }],
          },
          { code: 'const dev = import.meta.env.DEV;', filename: 'apps/web/src/pages/index.astro' },
        ],
        invalid: [
          {
            code: 'const url = import.meta.env.PUBLIC_API_URL;',
            filename: 'apps/web/src/pages/index.astro',
            options: [{ allowFiles: ['src/lib/api.ts'] }],
            errors: [{ messageId: 'publicEnv' }],
          },
          {
            code: "const url = import.meta.env['PUBLIC_OG_IMAGE_URL'];",
            filename: 'apps/web/src/components/Share.astro',
            options: [{ allowFiles: ['src/lib/api.ts'] }],
            errors: [{ messageId: 'publicEnv' }],
          },
        ],
      });
    }).not.toThrow();
  });
});

describe('no-client-island-outside-allowlist', () => {
  it('allows the AGENTS.md list and rejects a new client island', () => {
    expect(() => {
      astroTester.run('no-client-island-outside-allowlist', ruleFor('no-client-island-outside-allowlist'), {
        valid: [
          {
            code: '<DriverCompareTool client:load />',
            filename: 'apps/web/src/pages/compare/drivers.astro',
            options: [{ allowComponents: ['DriverCompareTool'] }],
          },
          { code: '<MysteryTool />', filename: 'apps/web/src/pages/index.astro' },
        ],
        invalid: [
          {
            code: '<MysteryTool client:load />',
            filename: 'apps/web/src/pages/index.astro',
            options: [{ allowComponents: ['DriverCompareTool'] }],
            errors: [{ messageId: 'clientIsland' }],
          },
          {
            code: '<MysteryTool client:only="react" />',
            filename: 'apps/web/src/pages/index.astro',
            options: [{ allowComponents: [] }],
            errors: [{ messageId: 'clientIsland' }],
          },
        ],
      });
    }).not.toThrow();
  });
});
