import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { apiRequest } from '../../support/app/request';
import { getTestDb, truncateAll } from '../../support/db/test-db';
import { createSeason } from '../../support/factories/season.factory';
import { createCircuit } from '../../support/factories/circuit.factory';
import { createTeam } from '../../support/factories/team.factory';
import { createDriver } from '../../support/factories/driver.factory';
import { createRace } from '../../support/factories/race.factory';
import { createRacePrediction } from '../../support/factories/prediction.factory';
import { createSprintPrediction } from '../../support/factories/sprintPrediction.factory';
import { createHistoryConstructor, createHistoryDriver } from '../../support/factories/history.factory';
import { CACHE_REFERENCE } from '../../../src/common/cache';

describe('sitemap (integration)', () => {
  const db = getTestDb();
  let year: number;
  let driverId: number;
  let teamId: number;
  let completedId: number;
  let sprintId: number;

  beforeAll(async () => {
    await truncateAll(db);

    const season = await createSeason(db, { year: 2097 });
    year = season.year;
    const circuit = await createCircuit(db, { circuitKey: 'sitemap-test-circuit' });
    const team = await createTeam(db, season.id, { teamKey: 'sitemap-test-team' });
    teamId = team.id;
    const driver = await createDriver(db, season.id, team.id);
    driverId = driver.id;

    const completed = await createRace(db, season.id, circuit.id, {
      roundNumber: 1, raceDate: '2097-03-01', name: 'Sitemap Completed GP', status: 'completed',
    });
    const sprint = await createRace(db, season.id, circuit.id, {
      roundNumber: 2, raceDate: '2097-04-01', name: 'Sitemap Sprint GP', status: 'completed',
      eventFormat: 'sprint',
    });
    completedId = completed.id;
    sprintId = sprint.id;
    await createRace(db, season.id, circuit.id, {
      roundNumber: 3, raceDate: '2097-05-01', name: 'Sitemap Scheduled GP', status: 'scheduled',
    });

    await createHistoryDriver(db, { f1dbId: 'sitemap-legacy-driver', name: 'Sitemap Legacy Driver' });
    await createHistoryConstructor(db, { f1dbId: 'sitemap-legacy-team', name: 'Sitemap Legacy Team' });
    await createRacePrediction(db, completedId, driverId);
    await createSprintPrediction(db, sprintId, driverId);
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  it('returns every season URL in one compact payload', async () => {
    const res = await apiRequest('/api/sitemap');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe(CACHE_REFERENCE);
    const { data } = (await res.json()) as {
      data: {
        races: Array<{ id: number; raceDate: string; hasSprint: boolean; status: string }>;
        drivers: Array<{ id: number }>;
        teams: Array<{ id: number }>;
        circuits: Array<{ circuitKey: string }>;
        predictions: Array<{ raceId: number }>;
        sprintPredictions: Array<{ raceId: number }>;
        historyDrivers: Array<{ f1dbId: string }>;
        historyConstructors: Array<{ f1dbId: string }>;
      };
    };

    expect(data.races).toHaveLength(3);
    expect(data.races.find((race) => race.id === sprintId)?.hasSprint).toBe(true);
    expect(data.races.find((race) => race.id === completedId)?.hasSprint).toBe(false);
    expect(data.races.find((race) => race.id === completedId)?.status).toBe('completed');
    expect(data.drivers).toContainEqual({ id: driverId });
    expect(data.teams).toContainEqual({ id: teamId });
    expect(data.circuits).toContainEqual({ circuitKey: 'sitemap-test-circuit' });
    expect(data.predictions).toContainEqual({ raceId: completedId });
    expect(data.sprintPredictions).toContainEqual({ raceId: sprintId });
    expect(data.historyDrivers).toContainEqual({ f1dbId: 'sitemap-legacy-driver' });
    expect(data.historyConstructors).toContainEqual({ f1dbId: 'sitemap-legacy-team' });
    expect(year).toBe(2097);
  });
});
