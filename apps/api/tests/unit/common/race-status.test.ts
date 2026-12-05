import { describe, expect, test } from 'bun:test';
import { BEFORE_QUALIFYING, isPending, isResolved, remainingRaces } from '../../../src/common/race-status';

describe('Race Status', () => {
  test('a completed or cancelled Race is resolved, and only the rest are pending', () => {
    expect(isResolved('completed')).toBe(true);
    expect(isResolved('cancelled')).toBe(true);
    expect(isPending('scheduled')).toBe(true);
    expect(isPending('qualifying_done')).toBe(true);
    expect(isPending('cancelled')).toBe(false);
    expect(isPending('completed')).toBe(false);
  });

  test('remainingRaces drops cancelled rounds as well as completed ones', () => {
    const races = [
      { id: 1, status: 'completed' },
      { id: 2, status: 'cancelled' },
      { id: 3, status: 'scheduled' },
      { id: 4, status: 'qualifying_done' },
    ];

    expect(remainingRaces(races).map((r) => r.id)).toEqual([3, 4]);
  });

  test('BEFORE_QUALIFYING is the pre-qualifying window and excludes cancelled', () => {
    expect([...BEFORE_QUALIFYING]).toEqual(['scheduled', 'sprint_qualifying_done', 'sprint_done']);
  });
});
