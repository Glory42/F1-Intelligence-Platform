import type { StatusResponse } from '../../common/types';
import type { Db } from '../../config/database';
import { desc, eq, sql } from 'drizzle-orm';
import {
  driverSeasonStats, predictionAccuracy, qualifyingResults, racePredictions, raceResults, races, seasons, teamSeasonStats,
} from '../../db/schema';

export async function findStatus(db: Db): Promise<StatusResponse> {
  const [coverageRows, lastRaceRows, driverMax, teamMax] = await Promise.all([
    db
      .select({
        year: seasons.year,
        races: sql<number>`count(distinct ${races.id})`,
        completed: sql<number>`count(distinct ${races.id}) filter (where ${races.status} = 'completed')`,
        withResults: sql<number>`count(distinct ${raceResults.raceId})`,
        withQualifying: sql<number>`count(distinct ${qualifyingResults.raceId})`,
        withPredictions: sql<number>`count(distinct ${racePredictions.raceId})`,
        accuracyComputedAt: sql<string | null>`max(${predictionAccuracy.computedAt})`,
      })
      .from(seasons)
      .leftJoin(races, eq(races.seasonId, seasons.id))
      .leftJoin(raceResults, eq(raceResults.raceId, races.id))
      .leftJoin(qualifyingResults, eq(qualifyingResults.raceId, races.id))
      .leftJoin(racePredictions, eq(racePredictions.raceId, races.id))
      .leftJoin(predictionAccuracy, eq(predictionAccuracy.seasonId, seasons.id))
      .groupBy(seasons.year)
      .orderBy(desc(seasons.year)),
    db
      .select({
        id: races.id, name: races.name, year: seasons.year, roundNumber: races.roundNumber,
        raceDate: races.raceDate, status: races.status,
      })
      .from(races)
      .innerJoin(seasons, eq(races.seasonId, seasons.id))
      .where(eq(races.status, 'completed'))
      .orderBy(desc(races.raceDate))
      .limit(1),
    db.select({ at: driverSeasonStats.updatedAt }).from(driverSeasonStats)
      .orderBy(desc(driverSeasonStats.updatedAt)).limit(1),
    db.select({ at: teamSeasonStats.updatedAt }).from(teamSeasonStats)
      .orderBy(desc(teamSeasonStats.updatedAt)).limit(1),
  ]);

  const standingsUpdatedAt = [driverMax[0]?.at, teamMax[0]?.at]
    .filter((date): date is Date => date instanceof Date)
    .sort((a, b) => b.getTime() - a.getTime())[0];

  return {
    generatedAt: new Date().toISOString(),
    standingsUpdatedAt: standingsUpdatedAt?.toISOString() ?? null,
    lastRace: lastRaceRows[0] ?? null,
    seasons: coverageRows.map((row) => {
      const completed = Number(row.completed);
      return {
        year: row.year,
        races: Number(row.races),
        completed,
        withResults: Number(row.withResults),
        withQualifying: Number(row.withQualifying),
        withPredictions: Number(row.withPredictions),
        resultsMissing: Math.max(0, completed - Number(row.withResults)),
        qualifyingMissing: Math.max(0, completed - Number(row.withQualifying)),
        predictionsMissing: Math.max(0, completed - Number(row.withPredictions)),
        accuracyComputedAt: row.accuracyComputedAt ? new Date(row.accuracyComputedAt).toISOString() : null,
      };
    }),
  };
}
