import { defineConfig } from 'eslint/config';
import baseConfig from './eslint.config.js';

/**
 * Type-aware anti-slop pass for Playwright specs and helpers. Small enough to
 * run in CI alongside the e2e suite.
 */
export default defineConfig([
  ...baseConfig,
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/no-unnecessary-type-assertion': 'error',
      '@typescript-eslint/await-thenable': 'error',
    },
  },
]);
