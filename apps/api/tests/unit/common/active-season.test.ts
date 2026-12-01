import { describe, expect, it } from 'bun:test';
import { activeSeasonYear } from '../../../src/common/active-season';

const january = new Date('2027-01-12T00:00:00Z');
const june = new Date('2027-06-12T00:00:00Z');

describe('activeSeasonYear', () => {
  it('keeps the last season with results until the new one has any', () => {
    const seasons = [
      { year: 2027, completedCount: 0 },
      { year: 2026, completedCount: 24 },
    ];

    expect(activeSeasonYear(seasons, january)).toBe(2026);
  });

  it('moves to the current year as soon as it has a completed race', () => {
    const seasons = [
      { year: 2027, completedCount: 1 },
      { year: 2026, completedCount: 24 },
    ];

    expect(activeSeasonYear(seasons, june)).toBe(2027);
  });

  it('falls back to the current year with no results at all', () => {
    expect(activeSeasonYear([{ year: 2026, completedCount: 0 }], june)).toBe(2027);
    expect(activeSeasonYear([], june)).toBe(2027);
  });
});
