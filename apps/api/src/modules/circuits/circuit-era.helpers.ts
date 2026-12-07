import type { drivers, teams, races } from '../../db/schema';
import type { CircuitDetailResponse } from '../../common/types';
import { toDriver, toTeam } from '../../common/mappers';
import { constructorKey, personKey } from '../../common/identity';
import type { WinnerRow } from './circuit-stats.helpers';

type RaceRow = typeof races.$inferSelect;
type TeamRow = typeof teams.$inferSelect;
type DriverRow = typeof drivers.$inferSelect;

export type Era = 'all' | 'modern' | 'legacy' | 'nineties';
export type EraMap<T> = Record<Era, T>;

export const ERAS: Era[] = ['all', 'modern', 'legacy', 'nineties'];

interface TeamWinEntry {
  team: TeamRow;
  wins: number;
  bestIdx: number;
}

export interface DriverWinEntry {
  driver: DriverRow;
  team: TeamRow;
  wins: number;
  bestIdx: number;
}

export interface EraWinAggregates {
  teamWinsByEra: EraMap<Map<string, TeamWinEntry>>;
  driverWinsByEra: EraMap<Map<string, DriverWinEntry>>;
}

function erasForYear(year: number): Era[] {
  const applicableEras: Era[] = ['all'];
  if (year >= 2018) applicableEras.push('modern');
  else if (year >= 2000) applicableEras.push('legacy');
  else if (year >= 1990) applicableEras.push('nineties');
  return applicableEras;
}

function emptyEraMap<T>(factory: () => T): EraMap<T> {
  return { all: factory(), modern: factory(), legacy: factory(), nineties: factory() };
}

export function aggregateEraWins(
  winnerRows: WinnerRow[],
  raceMap: Map<number, RaceRow>,
  raceOrder: Map<number, number>
): EraWinAggregates {
  const teamWinsByEra = emptyEraMap<Map<string, TeamWinEntry>>(() => new Map());
  const driverWinsByEra = emptyEraMap<Map<string, DriverWinEntry>>(() => new Map());

  for (const winner of winnerRows) {
    const currentIdx = raceOrder.get(winner.race_results.raceId) ?? 999;
    const race = raceMap.get(winner.race_results.raceId);
    const year = race ? new Date(race.raceDate).getFullYear() : 2000;
    // Keyed by outfit and person, so a rebrand or a respelt name doesn't split one entry's wins.
    const teamKey = constructorKey(winner.teams.teamKey);
    const driverKey = personKey(winner.drivers);

    for (const era of erasForYear(year)) {
      const teamWins = teamWinsByEra[era];
      const existingTeam = teamWins.get(teamKey);
      if (!existingTeam) {
        teamWins.set(teamKey, { team: winner.teams, wins: 1, bestIdx: currentIdx });
      } else {
        if (currentIdx < existingTeam.bestIdx) {
          existingTeam.bestIdx = currentIdx;
          existingTeam.team = winner.teams;
        }
        existingTeam.wins += 1;
      }

      const driverWins = driverWinsByEra[era];
      const existingDriver = driverWins.get(driverKey);
      if (!existingDriver) {
        driverWins.set(driverKey, { driver: winner.drivers, team: winner.teams, wins: 1, bestIdx: currentIdx });
      } else {
        if (currentIdx < existingDriver.bestIdx) {
          existingDriver.bestIdx = currentIdx;
          existingDriver.driver = winner.drivers;
          existingDriver.team = winner.teams;
        }
        existingDriver.wins += 1;
      }
    }
  }

  return { teamWinsByEra, driverWinsByEra };
}

export function buildDominanceByEra(
  teamWinsByEra: EraMap<Map<string, TeamWinEntry>>,
  driverWinsByEra: EraMap<Map<string, DriverWinEntry>>
): CircuitDetailResponse['dominance'] {
  const eraBlock = (era: Era): CircuitDetailResponse['dominance'][Era] => ({
    constructors: Array.from(teamWinsByEra[era].values())
      .sort((a, b) => b.wins - a.wins)
      .map((entry) => ({ team: toTeam(entry.team), wins: entry.wins })),
    drivers: Array.from(driverWinsByEra[era].values())
      .sort((a, b) => b.wins - a.wins)
      .map((entry) => ({ driver: toDriver(entry.driver, entry.team), wins: entry.wins })),
  });

  return {
    all: eraBlock('all'),
    modern: eraBlock('modern'),
    legacy: eraBlock('legacy'),
    nineties: eraBlock('nineties'),
  };
}
