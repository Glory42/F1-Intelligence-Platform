import type { AccuracyBreakdownRow, AccuracyBreakdowns } from '../../common/types';
import type { HistoryPredictionRow, HistoryProbRow, HistoryWinnerRow } from './prediction-history.helpers';

// Under this many races a hit rate says more about the calendar than the model.
export const MIN_BREAKDOWN_SAMPLE = 5;

export type BreakdownRace = {
  raceId: number;
  circuitKey: string;
  circuitName: string;
  teamKey: string;
  teamName: string;
  gridPosition: number | null;
  correct: boolean;
  brier: number;
};

export type GridRow = { raceId: number; driverId: number; gridPosition: number | null };

type Group = { key: string; label: string; races: BreakdownRace[] };

function summarize({ key, label, races }: Group): AccuracyBreakdownRow {
  const hits = races.filter((r) => r.correct).length;
  const suppressed = races.length < MIN_BREAKDOWN_SAMPLE;
  return {
    key,
    label,
    races: races.length,
    hits,
    accuracyPct: suppressed ? null : Math.round((hits / races.length) * 100),
    brier: suppressed ? null : Number((races.reduce((sum, r) => sum + r.brier, 0) / races.length).toFixed(4)),
    suppressed,
  };
}

function groupBy(
  races: BreakdownRace[],
  keyOf: (r: BreakdownRace) => string,
  labelOf: (r: BreakdownRace) => string,
): Group[] {
  const groups = new Map<string, Group>();
  for (const race of races) {
    const key = keyOf(race);
    const group = groups.get(key);
    if (group) group.races.push(race);
    else groups.set(key, { key, label: labelOf(race), races: [race] });
  }
  return [...groups.values()].sort((a, b) => b.races.length - a.races.length || a.label.localeCompare(b.label));
}

const GRID_BANDS = [
  { key: 'p1', label: 'P1', min: 1, max: 1 },
  { key: 'p2-3', label: 'P2–3', min: 2, max: 3 },
  { key: 'p4-10', label: 'P4–10', min: 4, max: 10 },
  { key: 'p11-plus', label: 'P11+', min: 11, max: Infinity },
  { key: 'unknown', label: 'No grid', min: -1, max: -1 },
] as const;

export function gridBand(gridPosition: number | null): string {
  if (gridPosition === null) return 'unknown';
  return GRID_BANDS.find((b) => gridPosition >= b.min && gridPosition <= b.max)?.key ?? 'unknown';
}

// One scored race: the model's pick, its team and grid slot, plus the whole-field Brier.
export function buildBreakdownRaces(
  rows: HistoryPredictionRow[],
  winners: HistoryWinnerRow[],
  probs: HistoryProbRow[],
  grids: GridRow[],
): BreakdownRace[] {
  const winnerByRace = new Map(winners.map((w) => [w.raceId, w.driver.id]));
  const probsByRace = new Map<number, HistoryProbRow[]>();
  for (const p of probs) probsByRace.set(p.raceId, [...(probsByRace.get(p.raceId) ?? []), p]);
  const gridByDriver = new Map(grids.map((g) => [`${g.raceId}:${g.driverId}`, g.gridPosition]));

  return rows.flatMap((row) => {
    const winnerId = winnerByRace.get(row.race.id);
    const field = probsByRace.get(row.race.id) ?? [];
    if (winnerId === undefined || field.length === 0) return [];
    const brier = field.reduce(
      (sum, p) => sum + (Number(p.winProbability) - (p.driverId === winnerId ? 1 : 0)) ** 2,
      0,
    );
    return [{
      raceId: row.race.id,
      circuitKey: row.circuit.circuitKey,
      circuitName: row.circuit.name,
      teamKey: row.team.teamKey,
      teamName: row.team.name,
      gridPosition: gridByDriver.get(`${row.race.id}:${row.driver.id}`) ?? null,
      correct: row.driver.id === winnerId,
      brier,
    }];
  });
}

export function buildAccuracyBreakdowns(races: BreakdownRace[], year: number): AccuracyBreakdowns {
  const byGrid = new Map<string, BreakdownRace[]>();
  for (const race of races) {
    const band = gridBand(race.gridPosition);
    byGrid.set(band, [...(byGrid.get(band) ?? []), race]);
  }
  return {
    year,
    minSample: MIN_BREAKDOWN_SAMPLE,
    circuits: groupBy(races, (r) => r.circuitKey, (r) => r.circuitName).map(summarize),
    teams: groupBy(races, (r) => r.teamKey, (r) => r.teamName).map(summarize),
    gridBands: GRID_BANDS.map((band) => summarize({
      key: band.key, label: band.label, races: byGrid.get(band.key) ?? [],
    })).filter((row) => row.races > 0),
  };
}
