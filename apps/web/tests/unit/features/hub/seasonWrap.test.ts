import { describe, expect, it } from 'vitest';
import { isSeasonComplete, nextSeasonOf } from '@/features/hub/seasonWrap';
import type { Race, SeasonSummary } from '@/types';

const race = (status: Race['status']): Race => ({ status } as Race);
const season = (year: number, raceCount: number): SeasonSummary => ({ year, raceCount, completedCount: 0 });

describe('isSeasonComplete', () => {
  it('is true only when every round is resolved and a final race exists', () => {
    expect(isSeasonComplete([race('completed'), race('completed')], race('completed'))).toBe(true);
    expect(isSeasonComplete([race('completed'), race('cancelled')], race('completed'))).toBe(true);
    expect(isSeasonComplete([race('completed'), race('scheduled')], race('completed'))).toBe(false);
    expect(isSeasonComplete([], null)).toBe(false);
    expect(isSeasonComplete([race('completed')], null)).toBe(false);
  });
});

describe('nextSeasonOf', () => {
  it('returns the earliest season after the active one', () => {
    expect(nextSeasonOf([season(2028, 0), season(2027, 24), season(2026, 23)], 2026)).toEqual(season(2027, 24));
  });

  it('returns null when no later season is known', () => {
    expect(nextSeasonOf([season(2026, 23)], 2026)).toBeNull();
    expect(nextSeasonOf([], 2026)).toBeNull();
  });
});
