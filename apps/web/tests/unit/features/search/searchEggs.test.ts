import { describe, expect, it } from 'vitest';
import { matchSearchEgg } from '@/features/search/searchEggs';

describe('matchSearchEgg', () => {
  it('normalises case and whitespace', () => {
    expect(matchSearchEgg('  Is  That   Glock ')?.id).toBe('glock');
    expect(matchSearchEgg('DOTD')?.confetti).toBe(true);
    expect(matchSearchEgg('boxbox')?.href).toBe('/boxbox');
  });

  it('matches nothing for ordinary queries', () => {
    expect(matchSearchEgg('verstappen')).toBeNull();
    expect(matchSearchEgg('')).toBeNull();
  });
});
