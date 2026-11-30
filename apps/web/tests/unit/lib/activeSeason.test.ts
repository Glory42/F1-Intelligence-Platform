import { describe, expect, it } from 'vitest';
import { activeSeasonYear } from '@/lib/activeSeason';
import type { SeasonSummary } from '@/types';

const season = (year: number, completedCount: number): SeasonSummary => ({ year, raceCount: 24, completedCount });
const JANUARY_2027 = new Date('2027-01-05T12:00:00Z');

describe('activeSeasonYear', () => {
  it('keeps the current season once it has a completed race', () => {
    expect(activeSeasonYear([season(2027, 1), season(2026, 24)], JANUARY_2027)).toBe(2027);
  });

  it('falls back to the latest completed season before the new year starts', () => {
    expect(activeSeasonYear([season(2027, 0), season(2026, 24)], JANUARY_2027)).toBe(2026);
  });

  it('ignores scheduled-only seasons and seasons without races', () => {
    expect(activeSeasonYear([season(2027, 0), season(2026, 0), season(2025, 22)], JANUARY_2027)).toBe(2025);
  });

  it('returns the current year when nothing has completed yet', () => {
    expect(activeSeasonYear([season(2027, 0)], JANUARY_2027)).toBe(2027);
  });
});
