import { eq, desc, asc, inArray, and } from 'drizzle-orm';
import type { Db } from '../../config/database';
import {
  races, circuits, racePredictions, driverPredictionFeatures,
  drivers, teams, seasons, driverSeasonStats, sprintPredictions, predictionAccuracy, qualifyingResults,
} from '../../db/schema';
import type { AccuracyBreakdowns, PredictionHistoryItem, IntelStandingRow, ModelInfo, SeasonAccuracy } from '../../common/types';
import { resolveSeason } from '../../common/standings';
import { GP, SPRINT, isDone, type AnySessionKind } from '../../common/session-kind';
import { CURRENT_MODEL_VERSIONS } from '../../common/feature-manifest';
import { aggregateAccuracyBySeason } from './accuracy.helpers';
import { buildAccuracyBreakdowns, buildBreakdownRaces, type GridRow } from './accuracy-breakdowns.helpers';
import { CalibrationService } from './calibration.service';
import {
  buildHistoryItems,
  buildProbPosMaps,
  buildWinnerMap,
  mergeHistoryByDateDesc,
  type HistoryPredictionRow,
  type HistoryProbRow,
  type HistoryWinnerRow,
} from './prediction-history.helpers';
import { aggregateSeasonScores, buildIntelStandingRows } from './intel-standings.helpers';

const calibration = new CalibrationService();

export class PredictionsService {
  // The Scorecard: GP and sprint predictions side by side. `year` omitted spans every season
  // (findAccuracyBySeason aggregates over all of them).
  async findHistory(db: Db, year?: number): Promise<PredictionHistoryItem[]> {
    const yearFilter = year !== undefined ? eq(seasons.year, year) : undefined;
    const [gpItems, sprintItems] = await Promise.all([
      this.scorecardItems(db, GP, yearFilter),
      this.scorecardItems(db, SPRINT, yearFilter),
    ]);
    return mergeHistoryByDateDesc(gpItems, sprintItems);
  }

  private async scorecardItems(
    db: Db,
    kind: AnySessionKind,
    yearFilter: ReturnType<typeof eq> | undefined,
  ): Promise<PredictionHistoryItem[]> {
    const rows = await this.fetchPredictionRows(db, kind.predictions, yearFilter);
    const doneIds = rows.filter((r) => isDone(kind, r.race.status)).map((r) => r.race.id);
    const [winners, probs] = await Promise.all([
      this.fetchWinners(db, kind.results, doneIds),
      this.fetchProbs(db, kind.features, rows.map((r) => r.race.id)),
    ]);
    return buildHistoryItems(rows, {
      actualWinnerMap: buildWinnerMap(winners),
      ...buildProbPosMaps(probs),
      isDone: (status) => isDone(kind, status),
      isSprint: kind.session === 'sprint',
    });
  }

  private async fetchPredictionRows(
    db: Db,
    table: AnySessionKind['predictions'],
    yearFilter: ReturnType<typeof eq> | undefined,
  ): Promise<HistoryPredictionRow[]> {
    const rows = await db
      .select({
        race: races,
        circuit: circuits,
        driver: drivers,
        team: teams,
        computedAt: table.computedAt,
        modelVersion: table.modelVersion,
      })
      .from(table)
      .innerJoin(races, eq(table.raceId, races.id))
      .innerJoin(seasons, eq(races.seasonId, seasons.id))
      .innerJoin(circuits, eq(races.circuitId, circuits.id))
      .innerJoin(drivers, eq(table.predictedWinnerId, drivers.id))
      .innerJoin(teams, eq(drivers.teamId, teams.id))
      .where(yearFilter)
      .orderBy(desc(races.raceDate));
    return rows;
  }

  private async fetchWinners(
    db: Db,
    table: AnySessionKind['results'],
    raceIds: number[],
  ): Promise<HistoryWinnerRow[]> {
    if (raceIds.length === 0) return [];
    return db
      .select({ raceId: table.raceId, driver: drivers, team: teams })
      .from(table)
      .innerJoin(drivers, eq(table.driverId, drivers.id))
      .innerJoin(teams, eq(drivers.teamId, teams.id))
      .where(and(inArray(table.raceId, raceIds), eq(table.finishPosition, 1)));
  }

  private async fetchProbs(
    db: Db,
    table: AnySessionKind['features'],
    raceIds: number[],
  ): Promise<HistoryProbRow[]> {
    if (raceIds.length === 0) return [];
    return db
      .select({
        raceId: table.raceId,
        driverId: table.driverId,
        winProbability: table.winProbability,
        predictedPosition: table.predictedPosition,
      })
      .from(table)
      .where(inArray(table.raceId, raceIds));
  }

  // A deploy can land before its migration: fall back rather than 500 on a missing table.
  private async findPrecomputedAccuracy(db: Db): Promise<SeasonAccuracy[]> {
    try {
      const rows = await db
        .select({ payload: predictionAccuracy.payload })
        .from(predictionAccuracy)
        .orderBy(desc(predictionAccuracy.year));
      return rows.map((row) => row.payload);
    } catch {
      return [];
    }
  }

  async findAccuracyBreakdowns(db: Db, year: number): Promise<AccuracyBreakdowns> {
    const rows = await this.fetchPredictionRows(db, racePredictions, eq(seasons.year, year));
    const doneIds = rows.filter((r) => isDone(GP, r.race.status)).map((r) => r.race.id);
    const [winners, probs, grids] = await Promise.all([
      this.fetchWinners(db, GP.results, doneIds),
      this.fetchProbs(db, GP.features, rows.map((r) => r.race.id)),
      this.fetchGrids(db, doneIds),
    ]);
    return buildAccuracyBreakdowns(buildBreakdownRaces(rows, winners, probs, grids), year);
  }

  private async fetchGrids(db: Db, raceIds: number[]): Promise<GridRow[]> {
    if (raceIds.length === 0) return [];
    return db
      .select({
        raceId: qualifyingResults.raceId,
        driverId: qualifyingResults.driverId,
        gridPosition: qualifyingResults.gridPosition,
      })
      .from(qualifyingResults)
      .where(inArray(qualifyingResults.raceId, raceIds));
  }

  async findAccuracyBySeason(db: Db): Promise<SeasonAccuracy[]> {
    const stored = await this.findPrecomputedAccuracy(db);
    // Before the ETL has filled the table (a fresh deploy), score the raw rows the old way.
    if (stored.length > 0) return stored;
    const [allHistory, gpCalibration] = await Promise.all([this.findHistory(db), calibration.findGpCalibration(db)]);
    return aggregateAccuracyBySeason(allHistory, gpCalibration);
  }

  async findIntelStandings(db: Db, year: number): Promise<IntelStandingRow[]> {
    const season = await resolveSeason(db, year);
    if (!season) return [];

    const raceIdsRows = await db
      .select({ id: races.id })
      .from(races)
      .innerJoin(racePredictions, eq(racePredictions.raceId, races.id))
      .where(eq(races.seasonId, season.id));

    if (!raceIdsRows.length) return [];
    const raceIds = raceIdsRows.map((r) => r.id);

    const featureRows = await db
      .select()
      .from(driverPredictionFeatures)
      .innerJoin(drivers, eq(driverPredictionFeatures.driverId, drivers.id))
      .innerJoin(teams, eq(drivers.teamId, teams.id))
      .innerJoin(races, eq(driverPredictionFeatures.raceId, races.id))
      .where(inArray(driverPredictionFeatures.raceId, raceIds))
      .orderBy(asc(races.raceDate));

    if (!featureRows.length) return [];

    const aggregated = aggregateSeasonScores(featureRows);
    const driverIds = aggregated.map((r) => r.driver.id);

    const seasonTotalRows = driverIds.length > 0
      ? await db
          .select({
            driverId: driverSeasonStats.driverId,
            sprintWins: driverSeasonStats.sprintWins,
            sprintPodiums: driverSeasonStats.sprintPodiums,
            sprintTotalPoints: driverSeasonStats.sprintTotalPoints,
            totalPoints: driverSeasonStats.totalPoints,
          })
          .from(driverSeasonStats)
          .where(and(
            inArray(driverSeasonStats.driverId, driverIds),
            eq(driverSeasonStats.seasonId, season.id),
          ))
      : [];

    return buildIntelStandingRows(aggregated, new Map(seasonTotalRows.map((s) => [s.driverId, s])));
  }

  async getModelInfo(db: Db): Promise<ModelInfo> {
    const [gp, sprint] = await Promise.all([
      db.select({ version: racePredictions.modelVersion })
        .from(racePredictions)
        .innerJoin(races, eq(racePredictions.raceId, races.id))
        .orderBy(desc(races.raceDate))
        .limit(1),
      db.select({ version: sprintPredictions.modelVersion })
        .from(sprintPredictions)
        .innerJoin(races, eq(sprintPredictions.raceId, races.id))
        .orderBy(desc(races.raceDate))
        .limit(1),
    ]);
    return {
      gpVersion: gp[0]?.version ?? CURRENT_MODEL_VERSIONS.gp,
      sprintVersion: sprint[0]?.version ?? CURRENT_MODEL_VERSIONS.sprint,
    };
  }
}
