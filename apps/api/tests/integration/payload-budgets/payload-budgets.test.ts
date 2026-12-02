import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PAYLOAD_BUDGET_BYTES } from '../../../src/common/constants';
import { apiRequest } from '../../support/app/request';
import { getTestDb, truncateAll } from '../../support/db/test-db';
import { createSeason } from '../../support/factories/season.factory';
import { createCircuit } from '../../support/factories/circuit.factory';
import { createTeam } from '../../support/factories/team.factory';
import { createDriver } from '../../support/factories/driver.factory';
import { createRace } from '../../support/factories/race.factory';
import { createRaceResult } from '../../support/factories/raceResult.factory';
import { createWeatherTrace } from '../../support/factories/raceStory.factory';
import { createLapTelemetry } from '../../support/factories/lapTelemetry.factory';
import { stintLaps } from '../../support/factories/lapTime.factory';
import { lapTimes, raceLapTraces, racePitStops, raceResults, raceStints } from '../../../src/db/schema';

const LAPS = 60;
const TEAMS = 10;
const PIT_STOPS = 2;
const SAMPLE_COUNT = 400;

function expectWithinBudget(route: string, body: string, maxBytes: number): void {
  const bytes = Buffer.byteLength(body, 'utf8');
  if (bytes > maxBytes) {
    throw new Error(
      `${route} answered ${(bytes / 1024).toFixed(1)} KB, over its ${(maxBytes / 1024).toFixed(0)} KB budget`,
    );
  }
}

// One race at a full-grid, full-distance shape: the budget only means something above the two-driver fixtures.
describe('payload budgets (integration)', () => {
  const db = getTestDb();
  let raceId: number;
  let firstDriverId: number;
  let firstCode: string;
  let secondDriverId: number;
  let secondCode: string;
  const lapRows: Array<typeof lapTimes.$inferInsert> = [];

  beforeAll(async () => {
    await truncateAll(db);
    const season = await createSeason(db, { year: 2086 });
    const circuit = await createCircuit(db, { circuitKey: 'budget-circuit' });
    const race = await createRace(db, season.id, circuit.id, { name: 'Budget Grand Prix', status: 'completed' });
    raceId = race.id;

    const resultRows: Array<typeof raceResults.$inferInsert> = [];
    const stintRows: Array<typeof raceStints.$inferInsert> = [];
    const stopRows: Array<typeof racePitStops.$inferInsert> = [];
    const traceRows: Array<typeof raceLapTraces.$inferInsert> = [];

    for (let teamIndex = 0; teamIndex < TEAMS; teamIndex += 1) {
      const team = await createTeam(db, season.id, { teamKey: `budget-team-${teamIndex}`, name: `Budget Team ${teamIndex}` });
      for (let seat = 0; seat < 2; seat += 1) {
        const position = teamIndex * 2 + seat + 1;
        const code = `B${String.fromCharCode(65 + teamIndex)}${seat}`;
        const driver = await createDriver(db, season.id, team.id, {
          driverNumber: position, code, firstName: `Budget${position}`, lastName: `Driver${position}`,
          // A real formula1.com headshot URL, as production stored them before the mirror.
          headshotUrl: `https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/B/${code}_Budget_Driver/${code}.png.transform/1col/image.png`,
        });
        if (position === 1) [firstDriverId, firstCode] = [driver.id, code];
        if (position === 2) [secondDriverId, secondCode] = [driver.id, code];

        resultRows.push({
          raceId: race.id, driverId: driver.id, finishPosition: position, gridPosition: position,
          points: String(26 - position), status: 'Finished', fastestLap: false,
        });
        (['SOFT', 'MEDIUM', 'HARD'] as const).forEach((compound, index) => {
          stintRows.push({
            raceId: race.id, driverId: driver.id, stintNumber: index + 1, compound,
            lapStart: index * 20 + 1, lapEnd: (index + 1) * 20, tyreAgeAtStart: 0,
          });
          lapRows.push(...stintLaps(race.id, driver.id, index + 1, compound, [index * 20 + 1, (index + 1) * 20])
            .map((lap) => ({ ...lap, lapTimeMs: 90_000 + (lap.tyreLife ?? 0) * 55 + (LAPS - lap.lapNumber) * 30 })));
        });
        for (let stop = 0; stop < PIT_STOPS; stop += 1) {
          stopRows.push({
            raceId: race.id, driverId: driver.id, lapNumber: 20 + stop * 20, stationaryMs: 2_400, pitLaneMs: 21_000,
          });
        }
        traceRows.push({
          raceId: race.id, driverId: driver.id,
          positions: Array.from({ length: LAPS }, (_, lap) => Math.min(20, position + (lap % 3) - 1)),
          gapsMs: Array.from({ length: LAPS }, (_, lap) => lap * 120 + position * 90),
          intervalsMs: Array.from({ length: LAPS }, (_, lap) => (lap === 0 ? null : 800 + (position % 5) * 100)),
          lapsDown: Array.from({ length: LAPS }, () => 0),
        });
      }
    }

    await db.insert(raceResults).values(resultRows);
    await db.insert(raceStints).values(stintRows);
    await db.insert(racePitStops).values(stopRows);
    await db.insert(raceLapTraces).values(traceRows);
    await db.insert(lapTimes).values(lapRows);
    await createWeatherTrace(db, race.id, {
      minuteOffsets: Array.from({ length: 120 }, (_, minute) => minute),
      airTempTenths: Array.from({ length: 120 }, (_, minute) => 240 + (minute % 5)),
      trackTempTenths: Array.from({ length: 120 }, (_, minute) => 390 + (minute % 7)),
      rainfall: Array.from({ length: 120 }, (_, minute) => minute > 90 && minute < 100),
    });

    const samples = {
      distanceM: Array.from({ length: SAMPLE_COUNT }, (_, i) => i * 15),
      timeMs: Array.from({ length: SAMPLE_COUNT }, (_, i) => i * 60),
      speed: Array.from({ length: SAMPLE_COUNT }, (_, i) => 120 + ((i * 7) % 200)),
      throttle: Array.from({ length: SAMPLE_COUNT }, (_, i) => (i % 9 === 0 ? 0 : 100)),
      brake: Array.from({ length: SAMPLE_COUNT }, (_, i) => (i % 9 === 0 ? 100 : 0)),
      gear: Array.from({ length: SAMPLE_COUNT }, (_, i) => 1 + (i % 8)),
      x: Array.from({ length: SAMPLE_COUNT }, (_, i) => (i * 3) % 1000),
      y: Array.from({ length: SAMPLE_COUNT }, (_, i) => (i * 5) % 1000),
    };
    await createLapTelemetry(db, race.id, firstDriverId, { lapNumber: 10, samples });
    await createLapTelemetry(db, race.id, secondDriverId, { lapNumber: 10, samples });
  });

  afterAll(async () => {
    await truncateAll(db);
  });

  const bodyFor = async (path: string): Promise<{ body: string; parsed: { data: unknown } }> => {
    const res = await apiRequest(path);
    expect(res.status).toBe(200);
    const body = await res.text();
    return { body, parsed: JSON.parse(body) as { data: unknown } };
  };

  it('keeps the strategy table under 15 KB for a full grid', async () => {
    const { body, parsed } = await bodyFor(`/api/races/${raceId}/strategy`);
    const drivers = (parsed.data as { drivers: unknown[] }).drivers;

    expect(drivers).toHaveLength(TEAMS * 2);
    expectWithinBudget('/api/races/:id/strategy', body, PAYLOAD_BUDGET_BYTES.strategy);
  });

  it('keeps strategy insights under 15 KB', async () => {
    const { body, parsed } = await bodyFor(`/api/races/${raceId}/strategy-insights`);
    const insights = parsed.data as { degradation: unknown[] };

    expect(insights.degradation.length).toBeGreaterThan(0);
    expectWithinBudget('/api/races/:id/strategy-insights', body, PAYLOAD_BUDGET_BYTES.strategyInsights);
  });

  it('keeps a full 60-lap race story under 40 KB', async () => {
    const { body, parsed } = await bodyFor(`/api/races/${raceId}/race-story`);
    const drivers = (parsed.data as { drivers: Array<{ positions: number[] }> }).drivers;

    expect(drivers).toHaveLength(TEAMS * 2);
    expect(drivers[0].positions).toHaveLength(LAPS);
    expectWithinBudget('/api/races/:id/race-story', body, PAYLOAD_BUDGET_BYTES.raceStory);
  });

  it('keeps a two-driver telemetry lap under 60 KB', async () => {
    const { body, parsed } = await bodyFor(`/api/races/${raceId}/telemetry?session=Q&a=${firstCode}&b=${secondCode}`);
    const laps = (parsed.data as { laps: Array<{ samples: { speed: number[] } }> }).laps;

    expect(laps).toHaveLength(2);
    expect(laps[0].samples.speed).toHaveLength(SAMPLE_COUNT);
    expectWithinBudget('/api/races/:id/telemetry', body, PAYLOAD_BUDGET_BYTES.telemetry);
  });
});
