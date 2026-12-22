export default {
  'apps/api/**/*.ts': () => [
    'pnpm --filter @f1/api typecheck',
    'pnpm --filter @f1/api lint',
  ],
  'apps/web/**/*.{ts,tsx,astro}': () => [
    'pnpm --filter @f1/web typecheck',
    'pnpm --filter @f1/web lint',
  ],
};
