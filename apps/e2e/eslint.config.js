import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { defineConfig, globalIgnores } from 'eslint/config';
import f1 from '../../tools/eslint-plugin-f1/index.js';

export default defineConfig([
  globalIgnores(['node_modules/**', 'test-results/**', 'playwright-report/**']),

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
      'f1/no-chained-type-assertions': 'error',
      'f1/no-conditional-empty-object-spread': 'error',
      'f1/no-focused-tests': 'error',
      'f1/no-module-mocking': 'error',
      'f1/no-skipped-tests': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // tsc owns undefined identifiers in TS; no-undef only produces false positives here.
      'no-undef': 'off',
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
    },
  },

  // Fixture payloads are mechanically sized, like schema and seed data.
  {
    files: ['fixtures/**/*.ts'],
    rules: { 'max-lines': 'off' },
  },

  // Browser-evaluated specs build minimal fixtures and assert the return value to
  // the app's real shape; production code has no such excuse.
  {
    files: ['tests/**/*.ts'],
    rules: {
      'f1/no-chained-type-assertions': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
]);
