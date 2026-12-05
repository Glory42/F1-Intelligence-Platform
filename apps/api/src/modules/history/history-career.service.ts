import { asc, desc, eq } from 'drizzle-orm';
import type { Db } from '../../config/database';
import {
  drivers, historyConstructorLineage, historyConstructorSeasons, historyConstructors, historyDrivers, seasons, teams,
} from '../../db/schema';
import type {
  DriverHistory, HistoryConstructorProfile, HistoryDriverProfile, TeamHistory,
} from '../../common/types';
import { f1dbConstructorId, f1dbPersonKey } from '../../common/identity';
import { loadCoreLinks } from './history.helpers';

type DriverRow = typeof historyDrivers.$inferSelect;
type ConstructorRow = typeof historyConstructors.$inferSelect;
type ConstructorSeason = { year: number; chassis: string | null; engine: string | null };

function driverStats(row: DriverRow): DriverHistory {
  return {
    f1dbId: row.f1dbId, name: row.name, dateOfBirth: row.dateOfBirth, nationality: row.nationality,
    championships: row.championships, raceStarts: row.raceStarts, raceWins: row.raceWins, podiums: row.podiums,
    polePositions: row.polePositions, fastestLaps: row.fastestLaps, careerPoints: Number(row.careerPoints),
    sprintWins: row.sprintWins, grandSlams: row.grandSlams,
    firstRaceDate: row.firstRaceDate, firstRaceName: row.firstRaceName, firstWinDate: row.firstWinDate,
    firstWinName: row.firstWinName, firstPodiumDate: row.firstPodiumDate, firstPodiumName: row.firstPodiumName,
    firstPoleDate: row.firstPoleDate, firstPoleName: row.firstPoleName,
  };
}

function constructorTotals(row: ConstructorRow): TeamHistory['constructor'] {
  return {
    f1dbId: row.f1dbId, name: row.name, championships: row.championships, raceStarts: row.raceStarts,
    raceWins: row.raceWins, podiums: row.podiums, polePositions: row.polePositions,
  };
}

function constructorSeasons(db: Db, f1dbId: string): Promise<ConstructorSeason[]> {
  return db.select({
    year: historyConstructorSeasons.year,
    chassis: historyConstructorSeasons.chassis,
    engine: historyConstructorSeasons.engine,
  })
    .from(historyConstructorSeasons)
    .where(eq(historyConstructorSeasons.constructorF1dbId, f1dbId))
    .orderBy(desc(historyConstructorSeasons.year));
}

export class HistoryCareerService {
  async findDriverByCoreId(db: Db, coreDriverId: number): Promise<DriverHistory | null> {
    const [core] = await db.select({ firstName: drivers.firstName, lastName: drivers.lastName })
      .from(drivers).where(eq(drivers.id, coreDriverId)).limit(1);
    if (!core) return null;
    const [row] = await db.select().from(historyDrivers)
      .where(eq(historyDrivers.matchKey, f1dbPersonKey(`${core.firstName} ${core.lastName}`))).limit(1);
    return row ? driverStats(row) : null;
  }

  async findDriverByF1dbId(db: Db, f1dbId: string): Promise<HistoryDriverProfile | null> {
    const [row] = await db.select().from(historyDrivers)
      .where(eq(historyDrivers.f1dbId, f1dbId)).limit(1);
    if (!row) return null;

    // Core rows are season-scoped; identity decides which ones belong to this F1DB person.
    const coreRows = await db.select({
      id: drivers.id, firstName: drivers.firstName, lastName: drivers.lastName, year: seasons.year,
      teamId: teams.id, teamName: teams.name, teamKey: teams.teamKey,
    })
      .from(drivers)
      .innerJoin(seasons, eq(drivers.seasonId, seasons.id))
      .innerJoin(teams, eq(drivers.teamId, teams.id))
      .orderBy(desc(seasons.year));
    const seasonsForDriver = coreRows
      .filter((core) => f1dbPersonKey(`${core.firstName} ${core.lastName}`) === row.matchKey)
      .map((core) => ({
        year: core.year, driverId: core.id, teamId: core.teamId, teamName: core.teamName, teamKey: core.teamKey,
      }));
    const latest = seasonsForDriver[0];

    return {
      ...driverStats(row),
      abbreviation: row.abbreviation,
      dateOfDeath: row.dateOfDeath,
      firstChampionshipDate: row.firstChampionshipDate,
      firstChampionshipName: row.firstChampionshipName,
      core: latest ? { id: latest.driverId, year: latest.year } : null,
      seasons: seasonsForDriver,
    };
  }

  async findTeamByCoreId(db: Db, coreTeamId: number): Promise<TeamHistory | null> {
    const [team] = await db.select({ teamKey: teams.teamKey }).from(teams).where(eq(teams.id, coreTeamId)).limit(1);
    if (!team) return null;
    const f1dbId = f1dbConstructorId(team.teamKey);
    const [[constructor], constructorSeasonRows] = await Promise.all([
      db.select().from(historyConstructors).where(eq(historyConstructors.f1dbId, f1dbId)).limit(1),
      constructorSeasons(db, f1dbId),
    ]);
    return constructor ? { constructor: constructorTotals(constructor), seasons: constructorSeasonRows } : null;
  }

  async findConstructorByF1dbId(db: Db, f1dbId: string): Promise<HistoryConstructorProfile | null> {
    const [row] = await db.select().from(historyConstructors)
      .where(eq(historyConstructors.f1dbId, f1dbId)).limit(1);
    if (!row) return null;

    const [links, seasonsForTeam, membership] = await Promise.all([
      loadCoreLinks(db),
      constructorSeasons(db, f1dbId),
      db.select({ parentF1dbId: historyConstructorLineage.parentF1dbId })
        .from(historyConstructorLineage)
        .where(eq(historyConstructorLineage.constructorF1dbId, f1dbId))
        .limit(1),
    ]);

    const members = membership[0]
      ? await db.select({
        f1dbId: historyConstructorLineage.constructorF1dbId,
        yearFrom: historyConstructorLineage.yearFrom,
        yearTo: historyConstructorLineage.yearTo,
        name: historyConstructors.name,
        raceWins: historyConstructors.raceWins,
        championships: historyConstructors.championships,
      })
        .from(historyConstructorLineage)
        .leftJoin(historyConstructors, eq(historyConstructorLineage.constructorF1dbId, historyConstructors.f1dbId))
        .where(eq(historyConstructorLineage.parentF1dbId, membership[0].parentF1dbId))
        .orderBy(asc(historyConstructorLineage.position))
      : [];
    const core = links.teams.get(f1dbId);

    return {
      ...constructorTotals(row),
      fullName: row.fullName,
      country: row.country,
      fastestLaps: row.fastestLaps,
      careerPoints: Number(row.careerPoints),
      core: core ? { id: core.id, teamKey: core.teamKey } : null,
      seasons: seasonsForTeam,
      lineage: members.map((member) => ({
        f1dbId: member.f1dbId, name: member.name ?? member.f1dbId,
        yearFrom: member.yearFrom, yearTo: member.yearTo,
        raceWins: member.raceWins ?? 0, championships: member.championships ?? 0,
      })),
    };
  }
}
