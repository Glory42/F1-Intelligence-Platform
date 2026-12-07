import { defineConfig } from 'eslint/config';
import baseConfig from './eslint.config.js';

/**
 * Type-aware anti-slop pass. `.astro` frontmatter is already checked by
 * `astro check`; this pass builds the TS program for the islands and loaders.
 * CI and the pre-push hook run it; lint-staged keeps the fast rules only.
 */
export default defineConfig([
  ...baseConfig,
  {
    files: ['src/**/*.{ts,tsx}'],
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
