import { describe, expect, it } from 'vitest';
import { legendFor } from '@/features/drivers/legendQuotes';

describe('legendFor', () => {
  it('matches known legends by name regardless of case or accents', () => {
    expect(legendFor('Fernando Alonso')?.quote).toContain('El Plan');
    expect(legendFor('Kimi Raikkonen')?.attribution).toBe('Kimi Räikkönen');
    expect(legendFor('  lewis hamilton ')?.quote).toBe('Still I Rise.');
  });

  it('has no quote for everyone else', () => {
    expect(legendFor('Some Rookie')).toBeNull();
  });
});
