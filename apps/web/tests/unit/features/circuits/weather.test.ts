import { describe, expect, it } from 'vitest';
import { sessionLabelsForRace } from '@/features/circuits/weather';

describe('sessionLabelsForRace', () => {
  it('labels a conventional weekend from the stored session dates', () => {
    const labels = sessionLabelsForRace({
      sprintQualifyingDate: null,
      sprintDate: null,
      qualifyingDate: '2026-03-07T05:00:00.000Z',
      raceDate: '2026-03-08',
    });

    expect(labels).toEqual({ '2026-03-07': 'QUALI', '2026-03-08': 'RACE' });
  });

  it('labels sprint sessions instead of calling Saturday FP', () => {
    const labels = sessionLabelsForRace({
      sprintQualifyingDate: '2026-03-13T05:00:00.000Z',
      sprintDate: '2026-03-14T04:00:00.000Z',
      qualifyingDate: '2026-03-14T08:00:00.000Z',
      raceDate: '2026-03-15',
    });

    expect(labels).toEqual({
      '2026-03-13': 'SQ',
      '2026-03-14': 'SPRINT · QUALI',
      '2026-03-15': 'RACE',
    });
  });

  it('has no labels without an upcoming race', () => {
    expect(sessionLabelsForRace(undefined)).toEqual({});
  });
});
