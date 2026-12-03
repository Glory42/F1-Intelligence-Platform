import { describe, expect, test } from 'vitest';
import { careerStatConfig, seasonStatConfig } from '../../../../src/features/compare/teamCompareConfig';
import type { TeamSeasonStats } from '../../../../src/types';

describe('seasonStatConfig', () => {
  test('championship points come from the API, matching the standings', () => {
    const row = seasonStatConfig.find((r) => r.label === 'Championship Points')!;
    const stats = { totalPoints: '560.0', sprintTotalPoints: '40.0', championshipPoints: '612.0' } as TeamSeasonStats;
    expect(row.value(stats)).toBe(612);
  });
});

describe('careerStatConfig', () => {
  test('points per race normalises seasons with different calendar lengths', () => {
    const totals = { entries: 100, wins: 20, podiums: 40, points: 800, dnfs: 10, poles: 0, bestFin: 2 };

    expect(careerStatConfig.find((r) => r.label === 'Win rate')!.value(totals)).toBeCloseTo(20);
    expect(careerStatConfig.find((r) => r.label === 'Points per race')!.value(totals)).toBeCloseTo(8);
  });
});
