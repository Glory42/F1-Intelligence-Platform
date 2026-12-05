import { describe, expect, it } from 'vitest';
import points from '../../../../../../docs/championship-points.json';
import { formatTitleOdds, pointsSystem } from '@/lib/f1/championshipMath';

describe('pointsSystem', () => {
  it('matches the shared points fixture for the 2021 Sprint era and the modern era', () => {
    expect(pointsSystem(2021).grandPrix).toEqual(points.grand_prix);
    expect(pointsSystem(2021).sprint).toEqual(points.sprint['2021']);
    expect(pointsSystem(2025).sprint).toEqual(points.sprint.default);
    expect(points.fastest_lap).toEqual({ from: 2019, to: 2024 });
    expect([2018, 2019, 2024, 2025].map((year) => pointsSystem(year).fastestLap)).toEqual([0, 1, 1, 0]);
  });
});

describe('formatTitleOdds', () => {
  it('rounds to whole percents, flags tiny non-zero odds and caps near-certainty at 100%', () => {
    expect([0.4213, 0.004, 0, 0.9971].map(formatTitleOdds)).toEqual(['42%', '<1%', '0%', '100%']);
  });
});
