import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const layout = readFileSync(new URL('../../../src/layouts/BaseLayout.astro', import.meta.url), 'utf8');

describe('BaseLayout fonts', () => {
  it('bundles the fonts instead of loading them from Google', () => {
    expect(layout).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
    expect(layout).toContain('@fontsource-variable/sora');
    expect(layout).toContain('@fontsource-variable/jetbrains-mono');
  });

  it('exposes the build id the cache warmup waits for', () => {
    expect(layout).toContain('<meta name="build" content={BUILD_ID} />');
    expect(layout).toContain("import { BUILD_ID } from '@/lib/buildId'");
  });
});
