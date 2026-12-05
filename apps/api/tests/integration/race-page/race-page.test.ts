import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { apiRequest } from '../../support/app/request';
import { getTestDb, truncateAll } from '../../support/db/test-db';
import { createSeason } from '../../support/factories/season.factory';
import { createCircuit } from '../../support/factories/circuit.factory';
import { createTeam } from '../../support/factories/team.factory';
import { createDriver } from '../../support/factories/driver.factory';
import { createRace } from '../../support/factories/race.factory';
import { createRaceResult } from '../../support/factories/raceResult.factory';
import { createQualifyingResult } from '../../support/factories/qualifying.factory';
import { createRacePrediction } from '../../support/factories/prediction.factory';
import { createDriverPredictionFeatures } from '../../support/factories/driverPredictionFeatures.factory';
import { createSprintPrediction } from '../../support/factories/sprintPrediction.factory';
import { createDriverSprintFeatures } from '../../support/factories/driverSprintFeatures.factory';
import { createSprintResult } from '../../support/factories/sprintResult.factory';
import { createFp2LongRun } from '../../support/factories/fp2LongRun.factory';
import { createRaceControlMessage } from '../../support/factories/raceControlMessage.factory';

interface RacePageBody {
  data: {
    session: 'race' | 'sprint';
    race: { id: number };
    results: Array<{ driver: { code: string }; status: string }>;
    qualifying: Array<{ driver: { code: string }; gridPosition: number }>;
    laps: unknown[];
    prediction: { predictedWinner: { code: string }; drivers: Array<Record<string, unknown>> } | null;
    longRuns: Array<{ driver: { code: string } }>;
    events: { raceControlMessages: Array<{ message: string }>; strategy: unknown; insights: unknown };
    circuitHistory: Array<{ raceId: number }>;
  };
}

describe('race page (integration)', () => {
  const db = getTestDb();
  let gpId: number;
  let sprintId: number;

  beforeAll(async () => {
    await truncateAll(db);
    const season = await createSeason(db, { year: 2095 });
    const circuit = await createCircuit(db, { circuitKey: 'race-page-circuit' });
    const team = await createTeam(db, season.id, { teamKey: 'race-page-team' });
    const lec = await createDriver(db, season.id, team.id, { driverNumber: 16, code: 'LEC' });
    const pia = await createDriver(db, season.id, team.id, { driverNumber: 81, code: 'PIA' });

    const gp = await createRace(db, season.id, circuit.id, {
      roundNumber: 1, name: 'Page Grand Prix', raceDate: '2095-03-01', status: 'completed', eventFormat: 'conventional',
    });
    gpId = gp.id;
    await createRaceResult(db, gp.id, lec.id, { finishPosition: 1, gridPosition: 2 });
    await createRaceResult(db, gp.id, pia.id, { finishPosition: 2, gridPosition: 1 });
    await createQualifyingResult(db, gp.id, pia.id, { gridPosition: 1 });
    await createQualifyingResult(db, gp.id, lec.id, { gridPosition: 2 });
    await createRacePrediction(db, gp.id, lec.id);
    await createDriverPredictionFeatures(db, gp.id, lec.id, { winProbability: '0.55000', predictedPosition: 1 });
    await createDriverPredictionFeatures(db, gp.id, pia.id, { winProbability: '0.45000', predictedPosition: 2 });
    await createFp2LongRun(db, gp.id, lec.id, { medianLapMs: 84_000 });
    await createRaceControlMessage(db, gp.id, { message: 'SAFETY CAR DEPLOYED' });

    const sprint = await createRace(db, season.id, circuit.id, {
      roundNumber: 2, name: 'Sprint Grand Prix', raceDate: '2095-04-01', status: 'completed', eventFormat: 'sprint',
    });
    sprintId = sprint.id;
    await createSprintResult(db, sprint.id, lec.id, { finishPosition: 1, gridPosition: 2 });
    await createSprintResult(db, sprint.id, pia.id, { finishPosition: null, gridPosition: 1, status: 'grid_set' });
    await createSprintPrediction(db, sprint.id, lec.id);
    await createDriverSprintFeatures(db, sprint.id, lec.id, { winProbability: '0.40000', predictedPosition: 1 });
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  it('answers a grand prix page in one call, with trimmed predictions and its events', async () => {
    const res = await apiRequest(`/api/races/${gpId}/page`);
    const { data } = (await res.json()) as RacePageBody;

    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=86400, immutable');
    expect(data.session).toBe('race');
    expect(data.race.id).toBe(gpId);
    expect(data.results.map((r) => r.driver.code)).toEqual(['LEC', 'PIA']);
    expect(data.qualifying.map((q) => q.driver.code)).toEqual(['PIA', 'LEC']);
    expect(data.longRuns.map((r) => r.driver.code)).toEqual(['LEC']);
    expect(data.events.raceControlMessages.map((m) => m.message)).toEqual(['SAFETY CAR DEPLOYED']);
    expect(data.circuitHistory.map((h) => h.raceId)).toEqual([sprintId, gpId]);
  });

  it('trims the prediction to the fields the page draws', async () => {
    const res = await apiRequest(`/api/races/${gpId}/page`);
    const { data } = (await res.json()) as RacePageBody;

    expect(data.prediction?.predictedWinner.code).toBe('LEC');
    expect(data.prediction?.drivers[0]).toEqual({
      driver: expect.objectContaining({ code: 'LEC' }),
      winProbability: expect.any(String),
      predictedPosition: expect.any(Number),
    });
    expect(JSON.stringify(data.prediction)).not.toContain('featureInfo');
  });

  it('answers a sprint page with its finished results, SQ grid and no long runs', async () => {
    const res = await apiRequest(`/api/races/${sprintId}/page?session=sprint`);
    const { data } = (await res.json()) as RacePageBody;

    expect(res.status).toBe(200);
    expect(data.session).toBe('sprint');
    expect(data.results.map((r) => [r.driver.code, r.status])).toEqual([['LEC', 'Finished'], ['PIA', 'grid_set']]);
    expect(data.qualifying.map((q) => [q.driver.code, q.gridPosition])).toEqual([['PIA', 1], ['LEC', 2]]);
    expect(data.prediction?.predictedWinner.code).toBe('LEC');
    expect(data.longRuns).toEqual([]);
  });

  it('404s a sprint page for a conventional weekend and an unknown race', async () => {
    const conventional = await apiRequest(`/api/races/${gpId}/page?session=sprint`);
    const missing = await apiRequest('/api/races/999999/page');

    expect([conventional.status, missing.status]).toEqual([404, 404]);
  });
});
