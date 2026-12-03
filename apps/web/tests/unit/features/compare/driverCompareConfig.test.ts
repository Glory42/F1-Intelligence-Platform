import { describe, expect, test } from 'vitest';
import { careerStatConfig, seasonStatConfig } from '../../../../src/features/compare/driverCompareConfig';
import type { DriverSeasonStats } from '../../../../src/types';

describe('seasonStatConfig', () => {
  test('championship points come from the API, matching the standings', () => {
    const row = seasonStatConfig.find((r) => r.label === 'Championship Points')!;
    const stats = { totalPoints: '309.0', sprintTotalPoints: '31.0', championshipPoints: '345.0' } as DriverSeasonStats;
    expect(row.value(stats)).toBe(345);
  });
});

describe('careerStatConfig', () => {
  test('career rates normalise eras with different calendar lengths', () => {
    const totals = { entries: 200, wins: 50, podiums: 100, points: 1000, dnfs: 20, poles: 30, bestFin: 1 };

    expect(careerStatConfig.find((r) => r.label === 'Win rate')!.value(totals)).toBeCloseTo(25);
    expect(careerStatConfig.find((r) => r.label === 'Podium rate')!.value(totals)).toBeCloseTo(50);
    expect(careerStatConfig.find((r) => r.label === 'Points per entry')!.value(totals)).toBeCloseTo(5);
  });

  test('rates stay at zero before a driver has an entry', () => {
    const empty = { entries: 0, wins: 0, podiums: 0, points: 0, dnfs: 0, poles: 0, bestFin: null };

    expect(careerStatConfig.find((r) => r.label === 'Win rate')!.value(empty)).toBe(0);
  });
});
