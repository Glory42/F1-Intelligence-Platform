import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import { defineConfig, globalIgnores } from 'eslint/config';
import f1 from '../../tools/eslint-plugin-f1/index.js';

// max-lines counts real code: blank lines and comments don't count toward the limit.
const maxLines = (max) => ['error', { max, skipBlankLines: true, skipComments: true }];

export default defineConfig([
  globalIgnores(['dist/**', '.astro/**', 'node_modules/**', 'src/env.d.ts', '.wrangler/**', 'coverage/**']),

  // .astro parsing (parser + plugin, no opinionated style rules)
  ...astro.configs['flat/base'],
  // Accessibility rules for .astro markup.
  ...astro.configs['flat/jsx-a11y-recommended'],

  // TS / TSX parsing
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    plugins: { f1 },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: globals.browser,
    },
    rules: {
      'f1/no-any-assertion': 'error',
      'f1/no-chained-type-assertions': 'error',
      'f1/no-conditional-empty-object-spread': 'error',
      'f1/no-focused-tests': 'error',
      'f1/no-module-mocking': [
        'error',
        {
          // Deliberate seams: the loaders are pure functions over lib/api, and
          // these tests exercise the shape of that boundary without a server.
          allowFiles: [
            'tests/unit/features/compare/CircuitCompareTool.test.tsx',
            'tests/unit/features/history/loadHistoryProfile.test.ts',
            'tests/unit/features/predictions/buildPredictionPageData.test.ts',
            'tests/unit/features/predictions/loadPredictionHubData.test.ts',
          ],
        },
      ],
      'f1/no-public-env': [
        'error',
        {
          // The modules that own the inlined value; extend deliberately.
          allowFiles: ['src/lib/api.ts', 'src/lib/shareImage.ts', 'src/middleware.ts'],
        },
      ],
      'f1/no-raw-api-fetch': [
        'error',
        {
          // API reads belong in lib/api.ts. These three fetch static or third-party
          // assets, not the platform API.
          allowFiles: [
            'src/lib/api.ts',
            'src/features/circuits/weather.ts',
            'src/features/docs/docsSearch.ts',
            'src/features/search/useGlobalSearch.ts',
          ],
        },
      ],
      'f1/no-skipped-tests': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // tsc owns undefined identifiers in TS; no-undef only produces false positives here.
      'no-undef': 'off',
      // Client errors are reported, never logged as page-state changes.
      'no-console': ['error', { allow: ['error'] }],
    },
  },

  // A <script> tag runs in the browser; page data is fetched in frontmatter.
  {
    files: ['src/**/*.astro'],
    plugins: { f1 },
    rules: {
      'f1/no-astro-client-fetch': 'error',
      // Keep this list equal to AGENTS.md's client-fetch exception.
      'f1/no-client-island-outside-allowlist': [
        'error',
        { allowComponents: ['CircuitCompareTool', 'CircuitsGrid', 'DriverCompareTool', 'TeamCompareTool', 'TitleWhatIf'] },
      ],
      'f1/no-public-env': [
        'error',
        { allowFiles: ['src/lib/api.ts', 'src/lib/shareImage.ts', 'src/middleware.ts'] },
      ],
      'f1/no-raw-api-fetch': [
        'error',
        {
          allowFiles: [
            'src/lib/api.ts',
            'src/features/circuits/weather.ts',
            'src/features/docs/docsSearch.ts',
            'src/features/search/useGlobalSearch.ts',
          ],
        },
      ],
    },
  },

  // Accessibility rules for the interactive React islands.
  {
    files: ['src/**/*.tsx'],
    plugins: { 'jsx-a11y': jsxA11y },
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      // The command palette focuses its input when the dialog opens: that is the intended interaction.
      'jsx-a11y/no-autofocus': 'off',
    },
  },

  // React hooks correctness (the codebase already has disable directives for these)
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },

  // File-size budget: a page composes sections and fetches data, so it runs longer
  // than a leaf component; pure logic modules should stay tight.

  // default for any source file
  {
    files: ['src/**/*.{ts,tsx,astro}'],
    rules: { 'max-lines': maxLines(200) },
  },

  // pages + layouts: frontmatter (fetch + shape) + a composition of sections
  {
    files: ['src/pages/**/*.astro', 'src/layouts/**/*.astro'],
    rules: { 'max-lines': maxLines(300) },
  },

  // components: display markup, plus room for one co-located <script>/<style>
  {
    files: ['src/**/components/**/*.{astro,tsx}'],
    rules: { 'max-lines': maxLines(250) },
  },

  // pure logic, hooks, lib helpers: keep these single-purpose (default 200 budget)

  // no budget for type decls, tests, or config
  {
    files: ['src/types/**/*.ts', 'tests/**/*.{ts,tsx}', '**/*.config.{js,ts,mjs,cjs}'],
    rules: { 'max-lines': 'off' },
  },

  // Test doubles build only the fields under test and assert the fixture to the
  // real response type; production code has no such excuse.
  {
    files: ['tests/**/*.{ts,tsx}'],
    rules: {
      'f1/no-chained-type-assertions': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
]);
