import { desc, eq } from 'drizzle-orm';
import type { Db } from '../../config/database';
import { drivers, historyDrivers, seasons, teams } from '../../db/schema';
import type { HistoryDriverProfile } from '../../common/types';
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

}
