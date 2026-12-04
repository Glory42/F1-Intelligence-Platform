import { asc, desc, eq } from 'drizzle-orm';
import type { Db } from '../../config/database';
import {
  drivers, historyConstructorLineage, historyConstructorSeasons, historyConstructors, historyDrivers, seasons, teams,
} from '../../db/schema';
import type { HistoryConstructorProfile, HistoryDriverProfile } from '../../common/types';
import { f1dbPersonKey } from '../../common/identity';
import { loadCoreLinks } from './history.helpers';

// The all-time pages read their own rows; keeping them out of HistoryService leaves each file inside
// the module budget and lets the records screens and the profile pages evolve separately.
export class HistoryProfileService {
  async findDriverProfile(db: Db, f1dbId: string): Promise<HistoryDriverProfile | null> {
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
      f1dbId: row.f1dbId, name: row.name, abbreviation: row.abbreviation,
      dateOfBirth: row.dateOfBirth, dateOfDeath: row.dateOfDeath, nationality: row.nationality,
      championships: row.championships, raceStarts: row.raceStarts, raceWins: row.raceWins, podiums: row.podiums,
      polePositions: row.polePositions, fastestLaps: row.fastestLaps, careerPoints: Number(row.careerPoints),
      sprintWins: row.sprintWins, grandSlams: row.grandSlams,
      firstRaceDate: row.firstRaceDate, firstRaceName: row.firstRaceName, firstWinDate: row.firstWinDate,
      firstWinName: row.firstWinName, firstPodiumDate: row.firstPodiumDate, firstPodiumName: row.firstPodiumName,
      firstPoleDate: row.firstPoleDate, firstPoleName: row.firstPoleName,
      firstChampionshipDate: row.firstChampionshipDate, firstChampionshipName: row.firstChampionshipName,
      core: latest ? { id: latest.driverId, year: latest.year } : null,
      seasons: seasonsForDriver,
    };
  }


  async findConstructorProfile(db: Db, f1dbId: string): Promise<HistoryConstructorProfile | null> {
    const [row] = await db.select().from(historyConstructors)
      .where(eq(historyConstructors.f1dbId, f1dbId)).limit(1);
    if (!row) return null;

    const [links, seasonsForTeam, membership] = await Promise.all([
      loadCoreLinks(db),
      db.select({ year: historyConstructorSeasons.year, chassis: historyConstructorSeasons.chassis, engine: historyConstructorSeasons.engine })
        .from(historyConstructorSeasons)
        .where(eq(historyConstructorSeasons.constructorF1dbId, f1dbId))
        .orderBy(desc(historyConstructorSeasons.year)),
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
      f1dbId: row.f1dbId, name: row.name, fullName: row.fullName, country: row.country,
      championships: row.championships, raceStarts: row.raceStarts, raceWins: row.raceWins, podiums: row.podiums,
      polePositions: row.polePositions, fastestLaps: row.fastestLaps, careerPoints: Number(row.careerPoints),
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
