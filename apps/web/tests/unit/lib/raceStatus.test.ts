import { describe, expect, it } from 'vitest';
import { allRoundsResolved, isPending, isResolved, remainingRaces } from '@/lib/raceStatus';

describe('Race Status', () => {
  it('treats completed and cancelled as resolved, never as pending', () => {
    expect(isResolved('completed')).toBe(true);
    expect(isResolved('cancelled')).toBe(true);
    expect(isPending('scheduled')).toBe(true);
    expect(isPending('qualifying_done')).toBe(true);
    expect(isPending('cancelled')).toBe(false);
  });

  it('keeps cancelled rounds out of the remaining list', () => {
    const races = [
      { id: 1, status: 'completed' as const },
      { id: 2, status: 'cancelled' as const },
      { id: 3, status: 'scheduled' as const },
    ];

    expect(remainingRaces(races).map((r) => r.id)).toEqual([3]);
  });

  it('a season is complete once every round is resolved, cancelled included', () => {
    expect(allRoundsResolved([{ status: 'completed' }, { status: 'cancelled' }])).toBe(true);
    expect(allRoundsResolved([{ status: 'completed' }, { status: 'scheduled' }])).toBe(false);
    expect(allRoundsResolved([])).toBe(false);
  });
});
