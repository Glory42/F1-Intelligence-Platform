import { defineConfig } from 'eslint/config';
import baseConfig from './eslint.config.js';

/**
 * Type-aware anti-slop pass. Kept separate from the fast syntax lint because
 * typescript-eslint has to build the TS program. CI and the pre-push hook run
 * it; lint-staged keeps the fast rules only.
 */
export default defineConfig([
  ...baseConfig,
  // seed.ts is excluded from tsconfig, so the type-aware program cannot see it.
  { ignores: ['src/db/seed.ts'] },
  {
    files: ['src/**/*.ts'],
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
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'as', objectLiteralTypeAssertions: 'never' },
      ],
    },
  },
]);
