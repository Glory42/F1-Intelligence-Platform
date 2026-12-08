import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import f1 from '../../tools/eslint-plugin-f1/index.js';

// max-lines counts real code: blank lines and comments don't count toward the limit.
const maxLines = (max) => ['error', { max, skipBlankLines: true, skipComments: true }];

export default defineConfig([
  globalIgnores(['node_modules/**', 'drizzle/**', 'dist/**', '.wrangler/**']),

  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    plugins: { f1 },
    languageOptions: {
      parser: tseslint.parser,
      ecmaVersion: 2022,
      globals: globals.node,
    },
    rules: {
      'f1/no-any-assertion': 'error',
      'f1/no-api-writes': 'error',
      'f1/no-chained-type-assertions': 'error',
      'f1/no-conditional-empty-object-spread': 'error',
      'f1/no-focused-tests': 'error',
      'f1/no-module-mocking': 'error',
      'f1/no-schema-outside-schema-dir': 'error',
      'f1/no-skipped-tests': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // tsc owns undefined identifiers in TS; no-undef only produces false positives here.
      'no-undef': 'off',
      // Workers has no console logger: structured failures go through console.error.
      'no-console': ['error', { allow: ['error'] }],
      // A TCP driver cannot run in a Workers isolate (AGENTS.md, critical constraint 1).
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'pg', message: 'Cloudflare Workers have no TCP sockets; use @neondatabase/serverless.' },
            { name: 'postgres', message: 'Cloudflare Workers have no TCP sockets; use @neondatabase/serverless.' },
          ],
          patterns: [
            {
              group: ['drizzle-orm/node-postgres', 'drizzle-orm/postgres-js'],
              message: 'Cloudflare Workers have no TCP sockets; use drizzle-orm/neon-http.',
            },
          ],
        },
      ],
    },
  },

  // One-off CLIs (migrations, seed, generated-artifact checks) log to the operator on purpose.
  {
    files: ['src/db/migrate.ts', 'src/db/seed.ts', 'scripts/**/*.ts'],
    rules: { 'no-console': 'off' },
  },

  // Seed is the one sanctioned API-side write: it fills a local/empty database.
  {
    files: ['src/db/seed.ts'],
    rules: { 'f1/no-api-writes': 'off' },
  },

  // drizzle-kit reads the URL from the shell; there is no request path to guard here.
  {
    files: ['drizzle.config.ts'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },

  // File-size budget, tiered by role: controllers/modules are pure glue; services
  // legitimately carry query + mapping weight; shared helpers shouldn't sprawl.

  // catch-all for any source file (config/, main.ts, db/migrate.ts)
  {
    files: ['src/**/*.ts'],
    rules: { 'max-lines': maxLines(150) },
  },

  // services + their extracted *.helpers.ts carry the query + mapping weight
  {
    files: ['src/modules/**/*.service.ts', 'src/modules/**/*.helpers.ts'],
    rules: { 'max-lines': maxLines(200) },
  },

  // shared transformation helpers: mappers, standings, aggregation
  {
    files: ['src/common/**/*.ts'],
    rules: { 'max-lines': maxLines(150) },
  },

  // controllers: parse Hono ctx → call service → return { data, error }
  {
    files: ['src/modules/**/*.controller.ts'],
    rules: { 'max-lines': maxLines(80) },
  },

  // modules: route wiring only
  {
    files: ['src/modules/**/*.module.ts'],
    rules: { 'max-lines': maxLines(50) },
  },

  // no budget: mechanically-sized schema / seed data, and tests
  {
    files: ['src/db/schema/**/*.ts', 'src/db/seed.ts', 'tests/**/*.ts'],
    rules: { 'max-lines': 'off' },
  },

  // Test doubles build only the fields under test and assert the fixture to the
  // real response type; production code has no such excuse.
  {
    files: ['tests/**/*.ts'],
    rules: {
      'f1/no-api-writes': 'off',
      'f1/no-chained-type-assertions': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
]);
