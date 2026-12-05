import { and, asc, desc, eq, gte, inArray, isNotNull, sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import type { Db } from '../../config/database';
import {
  historyConstructorLineage, historyConstructors, historyDrivers,
} from '../../db/schema';
import type {
  ConstructorLineage, HistoryMilestones, HistoryRecords, MilestoneEntry, RecordEntry,
} from '../../common/types';
import { buildChases, groupLineages, loadCoreLinks, type CoreLink } from './history.helpers';

const LEADERS = 10;
const MILESTONE_ROWS = 5;
// Below ~50 starts a handful of 1950s cameos (and Indy 500 one-offs) top every rate table.
const RATE_MIN_STARTS = 50;

export class HistoryService {
  async findRecords(db: Db): Promise<HistoryRecords> {
    const driverLeaders = (value: SQL<number> | PgColumn, where?: SQL) => db.select({
      f1dbId: historyDrivers.f1dbId, name: historyDrivers.name, nationality: historyDrivers.nationality,
      matchKey: historyDrivers.matchKey, value,
    })
      .from(historyDrivers).where(where)
      // Ties (seven titles each) fall back to wins, then name, so the order is stable.
      .orderBy(desc(value), desc(historyDrivers.raceWins), asc(historyDrivers.name)).limit(LEADERS);
    const constructorLeaders = (column: PgColumn) => db.select({
      f1dbId: historyConstructors.f1dbId, name: historyConstructors.name, nationality: historyConstructors.country, value: column,
    })
      .from(historyConstructors).orderBy(desc(column), desc(historyConstructors.raceWins), asc(historyConstructors.name)).limit(LEADERS);
    const rate = (column: PgColumn) => sql<number>`(${column}::float / ${historyDrivers.raceStarts})`;
    const rateFloor = gte(historyDrivers.raceStarts, RATE_MIN_STARTS);

    const [links, winRows, championshipRows, poleRows, podiumRows, startRows, cWinRows, cChampionshipRows, cPoleRows, winRateRows, poleRateRows, podiumRateRows] = await Promise.all([
      loadCoreLinks(db),
      driverLeaders(historyDrivers.raceWins),
      driverLeaders(historyDrivers.championships),
      driverLeaders(historyDrivers.polePositions),
      driverLeaders(historyDrivers.podiums),
      driverLeaders(historyDrivers.raceStarts),
      constructorLeaders(historyConstructors.raceWins),
      constructorLeaders(historyConstructors.championships),
      constructorLeaders(historyConstructors.polePositions),
      driverLeaders(rate(historyDrivers.raceWins), rateFloor),
      driverLeaders(rate(historyDrivers.polePositions), rateFloor),
      driverLeaders(rate(historyDrivers.podiums), rateFloor),
    ]);
    const driverEntry = (r: { f1dbId: string; name: string; nationality: string | null; matchKey: string; value: unknown }): RecordEntry => ({
      f1dbId: r.f1dbId, name: r.name, value: Number(r.value), nationality: r.nationality, ...linkFields(links.drivers.get(r.matchKey)),
    });
    const constructorEntry = (r: { f1dbId: string; name: string; nationality: string | null; value: unknown }): RecordEntry => ({
      f1dbId: r.f1dbId, name: r.name, value: Number(r.value), nationality: r.nationality, ...linkFields(links.teams.get(r.f1dbId)),
    });
    const drivers = {
      wins: winRows.map(driverEntry),
      championships: championshipRows.map(driverEntry),
      poles: poleRows.map(driverEntry),
      podiums: podiumRows.map(driverEntry),
      starts: startRows.map(driverEntry),
    };
    // Chases need the core links, so this one waits for the batch above.
    const activeKeys = [...links.drivers].filter(([, link]) => link.active).map(([key]) => key);
    const active = activeKeys.length === 0 ? [] : await db.select().from(historyDrivers).where(inArray(historyDrivers.matchKey, activeKeys));
    return {
      drivers,
      constructors: {
        wins: cWinRows.map(constructorEntry),
        championships: cChampionshipRows.map(constructorEntry),
        poles: cPoleRows.map(constructorEntry),
      },
      rates: {
        winRate: winRateRows.map(driverEntry),
        poleRate: poleRateRows.map(driverEntry),
        podiumRate: podiumRateRows.map(driverEntry),
      },
      rateMinStarts: RATE_MIN_STARTS,
      chases: buildChases(drivers, active.map((d) => ({
        f1dbId: d.f1dbId, name: d.name, nationality: d.nationality, ...linkFields(links.drivers.get(d.matchKey)),
        totals: { wins: d.raceWins, championships: d.championships, poles: d.polePositions, podiums: d.podiums, starts: d.raceStarts },
      }))),
    };
  }

  async findMilestones(db: Db): Promise<HistoryMilestones> {
    const d = historyDrivers;
    const milestone = (from: PgColumn, to: PgColumn, raceName: PgColumn, order: 'asc' | 'desc') => {
      const days = sql<number>`(${to} - ${from})`;
      return db
        .select({ f1dbId: d.f1dbId, name: d.name, nationality: d.nationality, matchKey: d.matchKey, days, raceName })
        .from(d)
        .where(and(isNotNull(from), isNotNull(to)))
        .orderBy(order === 'asc' ? asc(days) : desc(days), asc(d.name))
        .limit(MILESTONE_ROWS);
    };

    const [links, youngestWinner, youngestPole, youngestPodium, youngestStarter, oldestFirstWin, longestWaitForWin, youngestChampion, oldestChampion] = await Promise.all([
      loadCoreLinks(db),
      milestone(d.dateOfBirth, d.firstWinDate, d.firstWinName, 'asc'),
      milestone(d.dateOfBirth, d.firstPoleDate, d.firstPoleName, 'asc'),
      milestone(d.dateOfBirth, d.firstPodiumDate, d.firstPodiumName, 'asc'),
      milestone(d.dateOfBirth, d.firstRaceDate, d.firstRaceName, 'asc'),
      milestone(d.dateOfBirth, d.firstWinDate, d.firstWinName, 'desc'),
      milestone(d.firstRaceDate, d.firstWinDate, d.firstWinName, 'desc'),
      milestone(d.dateOfBirth, d.firstChampionshipDate, d.firstChampionshipName, 'asc'),
      milestone(d.dateOfBirth, d.lastChampionshipDate, d.lastChampionshipName, 'desc'),
    ]);
    const withLinks = (r: { f1dbId: string; name: string; nationality: string | null; matchKey: string; days: unknown; raceName: unknown }): MilestoneEntry => ({
      f1dbId: r.f1dbId, name: r.name, nationality: r.nationality, ...linkFields(links.drivers.get(r.matchKey)),
      days: Number(r.days), raceName: String(r.raceName ?? ''),
    });
    return {
      youngestWinner: youngestWinner.map(withLinks),
      youngestPole: youngestPole.map(withLinks),
      youngestPodium: youngestPodium.map(withLinks),
      youngestStarter: youngestStarter.map(withLinks),
      oldestFirstWin: oldestFirstWin.map(withLinks),
      longestWaitForWin: longestWaitForWin.map(withLinks),
      youngestChampion: youngestChampion.map(withLinks),
      oldestChampion: oldestChampion.map(withLinks),
    };
  }

  async findLineages(db: Db): Promise<ConstructorLineage[]> {
    const [links, rows] = await Promise.all([
      loadCoreLinks(db),
      db
        .select({
          parentF1dbId: historyConstructorLineage.parentF1dbId,
          position: historyConstructorLineage.position,
          constructorF1dbId: historyConstructorLineage.constructorF1dbId,
          yearFrom: historyConstructorLineage.yearFrom,
          yearTo: historyConstructorLineage.yearTo,
          name: historyConstructors.name,
          raceWins: historyConstructors.raceWins,
          championships: historyConstructors.championships,
        })
        .from(historyConstructorLineage)
        .leftJoin(historyConstructors, eq(historyConstructors.f1dbId, historyConstructorLineage.constructorF1dbId)),
    ]);
    return groupLineages(rows, links.teams);
  }

}

function linkFields(link: CoreLink | undefined): { coreId: number | null; active: boolean } {
  return { coreId: link?.id ?? null, active: link?.active ?? false };
}
