// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { describe as describePage } from '@/lib/seo';

describe('describePage', () => {
  it('joins the meaningful parts and collapses whitespace', () => {
    expect(describePage('Italian Grand Prix', 2025, '  Max Verstappen won. ', null, undefined))
      .toBe('Italian Grand Prix 2025 Max Verstappen won.');
  });

  it('ends long text on a word boundary within the search-result limit', () => {
    const description = describePage('word '.repeat(40));

    expect(description.length).toBeLessThanOrEqual(156);
    expect(description.endsWith('…')).toBe(true);
    expect(description).not.toContain('wor…');
  });

  it('keeps short text unchanged', () => {
    expect(describePage('Short description.')).toBe('Short description.');
  });
});
