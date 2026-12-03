import { Hono } from 'hono';
import { and, asc, desc, eq } from 'drizzle-orm';
import { readsQuery } from '../../common/query-params';
import type { Bindings, Driver } from '../../common/types';
import { createDb, type Db } from '../../config/database';
import { drivers, teams, circuits, seasons, races, raceResults } from '../../db/schema';
import { toDriver, toTeam, toCircuit } from '../../common/mappers';
import { CACHE_REFERENCE } from '../../common/cache';
import { isSamePerson, personKey } from '../../common/identity';

type DriverRow = typeof drivers.$inferSelect;

// Rows arrive newest season first, so the first row kept for a person is their latest season.
function latestRowPerPerson<T extends { driver: DriverRow }>(rows: T[]): T[] {
  const kept: T[] = [];
  const keys = new Set<string>();
  const byCode = new Map<string, DriverRow[]>();
  for (const row of rows) {
    const key = personKey(row.driver);
    const sameCode = byCode.get(row.driver.code) ?? [];
    if (keys.has(key) || sameCode.some((d) => isSamePerson(d, row.driver))) continue;
    kept.push(row);
    keys.add(key);
    byCode.set(row.driver.code, [...sameCode, row.driver]);
  }
  return kept;
}

async function getGlobalSearchData(db: Db) {

  const [teamRows, driverRows, allCircuits, raceRows] = await Promise.all([
    db
      .selectDistinctOn([teams.teamKey], { team: teams })
      .from(teams)
      .innerJoin(seasons, eq(teams.seasonId, seasons.id))
      .orderBy(teams.teamKey, desc(seasons.year)),
    db
      .select({ driver: drivers, team: teams })
      .from(drivers)
      .innerJoin(seasons, eq(drivers.seasonId, seasons.id))
      .innerJoin(teams, eq(drivers.teamId, teams.id))
      .orderBy(desc(seasons.year)),
    db.select().from(circuits),
    db
      .select({
        id: races.id,
        name: races.name,
        year: seasons.year,
        roundNumber: races.roundNumber,
        circuitKey: circuits.circuitKey,
        circuitName: circuits.name,
        winnerCode: drivers.code,
        winnerFirstName: drivers.firstName,
        winnerLastName: drivers.lastName,
      })
      .from(races)
      .innerJoin(seasons, eq(races.seasonId, seasons.id))
      .innerJoin(circuits, eq(races.circuitId, circuits.id))
      .leftJoin(raceResults, and(eq(raceResults.raceId, races.id), eq(raceResults.finishPosition, 1)))
      .leftJoin(drivers, eq(raceResults.driverId, drivers.id))
      .orderBy(desc(seasons.year), asc(races.roundNumber)),
  ]);

  const mappedDrivers: Driver[] = latestRowPerPerson(driverRows).map(({ driver: d, team: t }) => toDriver(d, t));

  return {
    drivers: mappedDrivers,
    teams: teamRows.map((r) => r.team).map(toTeam),
    circuits: allCircuits.map(toCircuit),
    races: raceRows.map((r) => ({
      id: r.id,
      name: r.name,
      year: r.year,
      roundNumber: r.roundNumber,
      circuitKey: r.circuitKey,
      circuitName: r.circuitName,
      winner: r.winnerCode && r.winnerFirstName && r.winnerLastName
        ? { code: r.winnerCode, fullName: `${r.winnerFirstName} ${r.winnerLastName}` }
        : null,
    })),
  };
}

const searchModule = new Hono<{ Bindings: Bindings }>();

searchModule.get('/', readsQuery([], async (c) => {
  const data = await getGlobalSearchData(createDb(c.env.DATABASE_URL));
  c.header('Cache-Control', CACHE_REFERENCE);
  return c.json({ data, error: null });
}));

export default searchModule;
