import { describe, expect, test } from 'bun:test';
import {
  buildAccuracyBreakdowns,
  buildBreakdownRaces,
  gridBand,
  MIN_BREAKDOWN_SAMPLE,
  type BreakdownRace,
} from '../../../../src/modules/predictions/accuracy-breakdowns.helpers';
import type { HistoryPredictionRow } from '../../../../src/modules/predictions/prediction-history.helpers';
import type { drivers, teams, races, circuits } from '../../../../src/db/schema';

const team: typeof teams.$inferSelect = {
  id: 1, seasonId: 2025, teamKey: 'red_bull', name: 'Red Bull Racing', nationality: 'Austrian',
  createdAt: new Date('2025-01-01T00:00:00Z'),
};

const circuit: typeof circuits.$inferSelect = {
  id: 5, circuitKey: 'monza', name: 'Monza', country: 'Italy', city: 'Monza',
  lapCount: 53, trackLengthKm: '5.793', overtakeRate: '0.850', numberOfCorners: 11, drsZones: 2,
  scProbability: '0.300', imageUrl: null, trackCategory: 'high_speed', createdAt: new Date('2025-01-01T00:00:00Z'),
};

const driver: typeof drivers.$inferSelect = {
  id: 10, seasonId: 2025, teamId: 1, driverNumber: 1, code: 'VER',
  firstName: 'Max', lastName: 'Verstappen', nationality: 'Dutch', headshotUrl: null, headshotKey: null,
  createdAt: new Date('2025-01-01T00:00:00Z'),
};

function race(id: number, status: (typeof races.$inferSelect)['status']): typeof races.$inferSelect {
  return {
    id, seasonId: 2025, circuitId: 5, roundNumber: id, name: `Race ${id}`,
    raceDate: '2025-03-01', raceDateUtc: null, status,
    eventFormat: 'conventional', qualifyingDate: null, sprintDate: null, sprintQualifyingDate: null,
    weather: 'dry', safetyCarLaps: 0, vscLaps: 0, airTempAvg: null, trackTempAvg: null, humidityAvg: null,
    sprintWeather: null, sprintSafetyCarLaps: null, sprintVscLaps: null, sprintAirTempAvg: null,
    sprintTrackTempAvg: null, sprintHumidityAvg: null, openf1RaceSessionKey: null, openf1SprintSessionKey: null,
    createdAt: new Date('2025-01-01T00:00:00Z'),
  };
}

function row(raceId: number): HistoryPredictionRow {
  return {
    race: race(raceId, 'completed'), circuit, driver, team,
    computedAt: new Date('2025-03-01T12:00:00Z'), modelVersion: 'weighted-v4',
  };
}

function scored(circuitKey: string, teamKey: string, gridPosition: number | null, correct: boolean, brier: number): BreakdownRace {
  return {
    raceId: 1, circuitKey, circuitName: `${circuitKey} circuit`,
    teamKey, teamName: `${teamKey} team`, gridPosition, correct, brier,
  };
}

describe('gridBand', () => {
  test('puts every starting slot in a scoring band', () => {
    expect([1, 2, 3, 4, 10, 11, 20, null].map(gridBand)).toEqual([
      'p1', 'p2-3', 'p2-3', 'p4-10', 'p4-10', 'p11-plus', 'p11-plus', 'unknown',
    ]);
  });
});

describe('buildAccuracyBreakdowns', () => {
  test('averages hit rate and Brier per circuit and suppresses small groups', () => {
    const races = [
      ...Array.from({ length: MIN_BREAKDOWN_SAMPLE }, (_, i) => scored('monza', 'red_bull', 1, i < 3, 2)),
      scored('spa', 'ferrari', 5, true, 4),
      scored('spa', 'ferrari', 5, false, 6),
    ];

    const out = buildAccuracyBreakdowns(races, 2025);

    const monza = out.circuits.find((c) => c.key === 'monza')!;
    expect(monza).toMatchObject({ races: MIN_BREAKDOWN_SAMPLE, hits: 3, accuracyPct: 60, brier: 2, suppressed: false });
    const spa = out.circuits.find((c) => c.key === 'spa')!;
    expect(spa).toMatchObject({ races: 2, hits: 1, accuracyPct: null, brier: null, suppressed: true });
  });

  test('groups by the pick team and orders grid bands', () => {
    const races = [
      ...Array.from({ length: 5 }, () => scored('monza', 'red_bull', 1, true, 1)),
      ...Array.from({ length: 5 }, () => scored('monza', 'ferrari', 6, false, 3)),
    ];

    const out = buildAccuracyBreakdowns(races, 2025);

    expect(out.teams.map((t) => [t.key, t.accuracyPct])).toEqual([['ferrari', 0], ['red_bull', 100]]);
    expect(out.gridBands.map((b) => b.key)).toEqual(['p1', 'p4-10']);
  });
});

describe('buildBreakdownRaces', () => {
  test('scores the field for Brier, the pick for the hit, and its qualifying grid slot', () => {
    const [race1] = buildBreakdownRaces(
      [row(1)],
      [{ raceId: 1, driver, team }],
      [
        { raceId: 1, driverId: 10, winProbability: '0.7', predictedPosition: 1 },
        { raceId: 1, driverId: 11, winProbability: '0.3', predictedPosition: 2 },
      ],
      [{ raceId: 1, driverId: 10, gridPosition: 2 }],
    );

    expect(race1).toMatchObject({ circuitKey: 'monza', teamKey: 'red_bull', gridPosition: 2, correct: true });
    expect(race1.brier).toBeCloseTo(0.18, 5);
  });
});
