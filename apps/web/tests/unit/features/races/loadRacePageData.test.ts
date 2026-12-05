import { describe, expect, test } from 'vitest';
import { server } from '../../../support/msw/server';
import { apiError, apiOk, recordApiRequests } from '../../../support/msw/routes';
import { circuit, driver, driverB } from '../../../support/msw/fixtures';
import { loadRacePageData } from '@/features/races/loadRacePageData';
import type {
  RacePageEvents, RacePagePrediction, RacePageResponse, LapSummary, LongRunRow, PredictionResponse, QualifyingResult, Race,
  RaceControlMessage, RaceResult, Driver, SprintPredictionResponse, SprintResult,
} from '@/types';

const NOW = new Date('2025-10-01T12:00:00Z');

const race: Race = {
  id: 7, seasonId: 2025, roundNumber: 16, name: 'Italian Grand Prix',
  raceDate: '2025-09-07T13:00:00Z', raceDateUtc: '2025-09-07T13:00:00Z',
  status: 'completed', eventFormat: 'conventional',
  qualifyingDate: null, sprintDate: null, sprintQualifyingDate: null, hasSprint: false,
  weather: 'dry', safetyCarLaps: 2, vscLaps: null, airTempAvg: '24.6', trackTempAvg: null, humidityAvg: null,
  sprintWeather: null, sprintSafetyCarLaps: null, sprintVscLaps: null,
  sprintAirTempAvg: null, sprintTrackTempAvg: null, sprintHumidityAvg: null,
  circuit,
};

const results: RaceResult[] = [
  { id: 1, raceId: 7, driverId: 10, finishPosition: 1, gridPosition: 1, points: '25', status: 'Finished', fastestLap: false, driver },
  { id: 2, raceId: 7, driverId: 11, finishPosition: 2, gridPosition: 2, points: '18', status: 'Finished', fastestLap: true, driver: driverB },
];
const qualifying: QualifyingResult[] = [
  { id: 1, driverId: 10, gridPosition: 1, q1TimeMs: null, q2TimeMs: null, q3TimeMs: 80_000, sector1Ms: null, sector2Ms: null, sector3Ms: null, speedSt: null, driver },
];
const laps: LapSummary[] = [{ driverId: 11, fastestLapMs: 81_234, avgLapMs: 83_000, totalLaps: 53, driver: driverB }];
const longRuns: LongRunRow[] = [
  { driver: driverB, compound: 'MEDIUM', sessionType: 'FP2', medianLapMs: 84_120, stintLength: 9, deltaToFastestMs: 0 },
];
const circuitHistory = [
  { raceId: 3, raceName: 'Italian Grand Prix', raceDate: '2023-09-03', year: 2023, hasSprint: false, winner: null },
  { raceId: 7, raceName: 'Italian Grand Prix', raceDate: '2025-09-07', year: 2025, hasSprint: false, winner: null },
];

function gpPrediction(predictedWinner = driver): PredictionResponse {
  const features = {} as PredictionResponse['drivers'][number]['features'];
  return {
    race, predictedWinner, computedAt: '2025-09-06T20:00:00Z', modelVersion: 'weighted-v4', featureInfo: [],
    drivers: [
      { driver: driverB, winProbability: '0.31000', podiumProbability: null, preQualiProbability: null, predictedPosition: 2, gridPosition: 2, features },
      { driver, winProbability: '0.46000', podiumProbability: null, preQualiProbability: null, predictedPosition: 1, gridPosition: 1, features },
    ],
  };
}

function trimmed(prediction: PredictionResponse | SprintPredictionResponse | null): RacePagePrediction | null {
  if (!prediction) return null;
  return {
    predictedWinner: prediction.predictedWinner,
    drivers: prediction.drivers.map(({ driver: d, winProbability, predictedPosition }) => ({ driver: d, winProbability, predictedPosition })),
  };
}

const quietEvents: RacePageEvents = { raceControlMessages: [], overtakes: [], teamRadio: [], strategy: null, insights: null };

type GpPage = RacePageResponse;
type SprintPage = RacePageResponse;

function gpPage(overrides: Partial<GpPage> = {}): GpPage {
  return {
    session: 'race', race, results, qualifying, laps,
    prediction: trimmed(gpPrediction()), longRuns: [], events: quietEvents, circuitHistory,
    ...overrides,
  };
}

function serveGp(overrides: Partial<GpPage> = {}): void {
  server.use(apiOk('/api/races/7/page', gpPage(overrides)));
}

describe('loadRacePageData: grand prix', () => {
  test('a completed race shows results, qualifying, lap chart and circuit tabs', async () => {
    serveGp();

    const data = await loadRacePageData('gp', 7, { now: NOW });

    expect(data.tabs.map((t) => t.id)).toEqual(['results', 'qualifying', 'laps', 'circuit']);
    expect(data.activeTab).toBe('results');
    expect(data.schedule).toEqual([{ label: 'Race', date: '2025-09-07T13:00:00Z', state: 'done' }]);
  });

  test('a ?tab= picks the active tab, unknown ids fall back to the first', async () => {
    serveGp();

    const laps = await loadRacePageData('gp', 7, { now: NOW, tab: 'laps' });
    const unknown = await loadRacePageData('gp', 7, { now: NOW, tab: 'nope' });
    const unavailable = await loadRacePageData('gp', 7, { now: NOW, tab: 'long-runs' });

    expect(laps.activeTab).toBe('laps');
    expect(unknown.activeTab).toBe('results');
    expect(unavailable.activeTab).toBe('results');
  });

  test('after qualifying the race is not done: no results or laps tabs, zap badge, countdown on', async () => {
    serveGp({ race: { ...race, status: 'qualifying_done' } });

    const data = await loadRacePageData('gp', 7, { now: NOW });

    expect(data.isDone).toBe(false);
    expect(data.tabs.map((t) => t.id)).toEqual(['qualifying', 'circuit']);
    expect(data.status).toEqual({ icon: 'zap', label: 'qualifying done', toneClass: 'border-yellow-500/30 text-yellow-400/70' });
    expect(data.countdownTo).toBe('2025-09-07T13:00:00Z');
  });

  test('practice long runs get a tab after qualifying, and lead the page before qualifying', async () => {
    serveGp({ longRuns });
    const completed = await loadRacePageData('gp', 7, { now: NOW });

    serveGp({ race: { ...race, status: 'scheduled' }, results: [], qualifying: [], laps: [], longRuns });
    const friday = await loadRacePageData('gp', 7, { now: NOW });

    expect(completed.tabs.map((t) => t.id)).toEqual(['results', 'qualifying', 'long-runs', 'laps', 'circuit']);
    expect(completed.longRuns).toEqual(longRuns);
    expect(friday.tabs.map((t) => t.id)).toEqual(['long-runs', 'circuit']);
    expect(friday.activeTab).toBe('long-runs');
  });

  test('scores the prediction against the result', async () => {
    serveGp({ prediction: trimmed(gpPrediction(driverB)) });

    const data = await loadRacePageData('gp', 7, { now: NOW });

    expect(data.podium.map((p) => p.driver.code)).toEqual(['VER', 'LEC']);
    expect(data.confidence).toBe(46);
    expect(data.predCorrect).toBe(false);
    expect(data.actualWinnerName).toBe('Max Verstappen');
  });

  test('race event tabs slot in before the circuit; from 2026 the radio tab shows even when empty', async () => {
    const message: RaceControlMessage = {
      id: 1, raceId: 7, date: '2025-09-07T13:10:00Z', lapNumber: 3, category: 'Flag',
      flag: 'YELLOW', scope: 'Sector', sector: 2, driverNumber: null, message: 'YELLOW IN TRACK SECTOR 2',
    };
    serveGp({ events: { ...quietEvents, raceControlMessages: [message] } });
    const in2025 = await loadRacePageData('gp', 7, { now: NOW });

    serveGp({ race: { ...race, raceDate: '2026-03-08T04:00:00Z' } });
    const in2026 = await loadRacePageData('gp', 7, { now: NOW });

    expect(in2025.tabs.map((t) => t.id)).toEqual(['results', 'qualifying', 'laps', 'incidents', 'circuit']);
    expect(in2025.events.raceControlMessages).toHaveLength(1);
    expect(in2025.eventTabs).toEqual([{ id: 'incidents', label: 'Incidents' }]);
    expect(in2026.tabs.map((t) => t.id)).toEqual(['results', 'qualifying', 'laps', 'team-radio', 'circuit']);
  });

  test('fills the hero: other seasons here, race conditions, fastest lap and analysis links', async () => {
    serveGp();

    const data = await loadRacePageData('gp', 7, { now: NOW });

    expect(data.yearItems).toEqual([{ year: 2025, href: '/races/7' }, { year: 2023, href: '/races/3' }]);
    expect(data.conditions).toEqual([{ label: 'SC Laps', val: 2 }, { label: 'Air', val: '25°C' }]);
    expect(data.fastestLap).toEqual({ code: 'LEC', timeStr: '1:21.234' });
    expect(data.sessionDate).toBe('2025-09-07T13:00:00Z');
    expect(data.links).toEqual([
      { href: '/races/7/race-story', label: 'Race story' },
      { href: '/races/7/telemetry', label: 'Telemetry' },
    ]);
  });

  test('lists grid drops: qualified one place, started another or from the pit lane', async () => {
    const qualified: QualifyingResult[] = [
      { ...qualifying[0], driverId: 10, gridPosition: 1, driver },
      { ...qualifying[0], id: 2, driverId: 11, gridPosition: 2, driver: driverB },
    ];
    serveGp({
      qualifying: qualified,
      results: [{ ...results[0], gridPosition: 6 }, { ...results[1], gridPosition: 0 }],
    });

    const data = await loadRacePageData('gp', 7, { now: NOW });

    expect(data.drops).toEqual([
      { code: 'VER', qualified: 1, started: 6, places: 5, pitLane: false },
      { code: 'LEC', qualified: 2, started: null, places: null, pitLane: true },
    ]);
    expect(data.driverMap.get(11)?.code).toBe('LEC');
  });

  test('a missing race is an error; an empty prediction or circuit only empties its slice', async () => {
    serveGp({ prediction: null, circuitHistory: [] });
    const partial = await loadRacePageData('gp', 7, { now: NOW });

    server.use(apiError('/api/races/7/page', 404));
    const missing = await loadRacePageData('gp', 7, { now: NOW });

    expect(partial).toMatchObject({ error: null, prediction: null, predCorrect: null, longRuns: [], yearItems: [], confidence: 0 });
    expect(partial.race?.name).toBe('Italian Grand Prix');
    expect(missing).toMatchObject({ error: 'API 404: /api/races/7/page?session=race', race: null, results: [], tabs: [] });
  });
});

const sprintRace: Race = {
  ...race, hasSprint: true, status: 'qualifying_done', sprintDate: '2025-09-06T15:00:00Z',
  sprintSafetyCarLaps: 1, sprintAirTempAvg: '21.2',
};

function sprintRow(driverId: number, d: Driver, finishPosition: number | null, gridPosition: number, status = 'Finished'): SprintResult {
  return {
    id: driverId, raceId: 7, driverId, finishPosition, gridPosition, points: '8', status, fastestLap: false,
    sq1TimeMs: 90_000, sq2TimeMs: null, sq3TimeMs: null, sqSector1Ms: null, sqSector2Ms: null, sqSector3Ms: null,
    sqSpeedSt: null, driver: d,
  };
}

function sprintQualifyingRow(driverId: number, d: Driver, gridPosition: number): QualifyingResult {
  return {
    id: driverId, driverId, gridPosition, q1TimeMs: 90_000, q2TimeMs: null, q3TimeMs: null,
    sector1Ms: null, sector2Ms: null, sector3Ms: null, speedSt: null, driver: d,
  };
}

function sprintPage(overrides: Partial<SprintPage> = {}): SprintPage {
  return {
    session: 'sprint', race: sprintRace,
    results: [sprintRow(10, driver, 1, 2), sprintRow(11, driverB, null, 1, 'grid_set')],
    qualifying: [sprintQualifyingRow(11, driverB, 1), sprintQualifyingRow(10, driver, 2)],
    laps, prediction: null, longRuns: [], events: quietEvents, circuitHistory,
    ...overrides,
  };
}

function serveSprint(overrides: Partial<SprintPage> = {}): void {
  server.use(apiOk('/api/races/7/page', sprintPage(overrides)));
}

describe('loadRacePageData: sprint', () => {
  test('once the sprint has run it shows results without grid-only rows, and the SQ grid with all of them', async () => {
    serveSprint();

    const data = await loadRacePageData('sprint', 7, { now: NOW });

    expect(data.isDone).toBe(true);
    expect(data.status).toEqual({ icon: 'check', label: 'sprint done', toneClass: 'border-orange-500/30 text-orange-400/70' });
    expect(data.tabs).toEqual([
      { id: 'results', label: 'Results' }, { id: 'qualifying', label: 'Sprint Quali' },
      { id: 'laps', label: 'Lap Chart' }, { id: 'circuit', label: 'Circuit' },
    ]);
    expect(data.results.map((r) => r.driver.code)).toEqual(['VER']);
    expect(data.qualifying.map((q) => q.driver.code)).toEqual(['LEC', 'VER']);
  });

  test('before the sprint: countdown to the sprint, its own prediction, sprint events and sprint-only seasons', async () => {
    const requested = recordApiRequests();
    const upcoming: Race = { ...sprintRace, status: 'sprint_qualifying_done' };
    const prediction: SprintPredictionResponse = {
      race: upcoming, predictedWinner: driverB, computedAt: '2025-09-05T20:00:00Z', modelVersion: 'sprint-v2', featureInfo: [],
      drivers: [{ driver: driverB, winProbability: '0.52000', podiumProbability: null, preQualiProbability: null, predictedPosition: 1, gridPosition: 1, features: {} as PredictionResponse['drivers'][number]['features'] }],
    };
    serveSprint({
      race: upcoming, prediction: trimmed(prediction), results: [], qualifying: [sprintQualifyingRow(10, driver, 1)],
      laps: [], circuitHistory: [],
    });

    const data = await loadRacePageData('sprint', 7, { now: NOW });

    expect(data).toMatchObject({
      isDone: false, countdownTo: '2025-09-06T15:00:00Z', sessionDate: '2025-09-06T15:00:00Z',
      confidence: 52, predCorrect: null, actualWinnerName: null, links: [], yearItems: [],
      status: { icon: 'timer', label: 'sprint upcoming' },
      conditions: [{ label: 'SC Laps', val: 1 }, { label: 'Air', val: '21°C' }],
    });
    expect(data.tabs.map((t) => t.id)).toEqual(['qualifying', 'circuit']);
    expect(requested).toContain('/api/races/7/page?session=sprint');
  });
});
