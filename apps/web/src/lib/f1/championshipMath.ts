export interface PointsSystem {
  grandPrix: number[];
  sprint: number[];
  fastestLap: number;
}

const GRAND_PRIX_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];

// The fastest-lap bonus point existed 2019–2024. Sprints paid the top 3 in 2021 and the top 8 from 2022.
// docs/championship-points.json is the shared copy the Python tests read too.
export function pointsSystem(year: number): PointsSystem {
  return {
    grandPrix: GRAND_PRIX_POINTS,
    sprint: year <= 2021 ? [3, 2, 1] : [8, 7, 6, 5, 4, 3, 2, 1],
    fastestLap: year >= 2019 && year <= 2024 ? 1 : 0,
  };
}

export function formatTitleOdds(p: number): string {
  if (p >= 0.995) return '100%';
  if (p > 0 && p < 0.01) return '<1%';
  return `${Math.round(p * 100)}%`;
}
