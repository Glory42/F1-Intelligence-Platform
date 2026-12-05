import type { Db } from '../../config/database';
import type { circuits, races } from '../../db/schema';
import { GP } from '../../common/session-kind';
import { findPrediction } from '../../common/session-reads';
import type {
  QualifyingResult, RacePagePrediction, RacePageResponse, RaceResult, SprintResult,
} from '../../common/types';
import { RacesService } from '../races/races.service';
import { LongRunsService } from '../races/long-runs.service';
import { SprintService } from '../sprint/sprint.service';
import { RaceEventsService } from '../race-events/race-events.service';
import { StrategyService } from '../strategy/strategy.service';
import { StrategyInsightsService } from '../strategy/strategy-insights.service';
import { CircuitsService } from '../circuits/circuits.service';

type RaceRow = typeof races.$inferSelect;
type CircuitRow = typeof circuits.$inferSelect;

function trimPrediction(
  prediction: { predictedWinner: RacePagePrediction['predictedWinner']; drivers: RacePagePrediction['drivers'] } | null,
): RacePagePrediction | null {
  if (!prediction) return null;
  return {
    predictedWinner: prediction.predictedWinner,
    drivers: prediction.drivers.map(({ driver, winProbability, predictedPosition }) => ({
      driver, winProbability, predictedPosition,
    })),
  };
}

// Sprint qualifying times live on the sprint result row; the page's grid is the same shape as a GP
// qualifying sheet, so the web no longer re-derives it.
function sprintQualifyingGrid(results: SprintResult[]): QualifyingResult[] {
  return [...results]
    .sort((a, b) => a.gridPosition - b.gridPosition)
    .map((r) => ({
      id: r.id,
      driverId: r.driverId,
      gridPosition: r.gridPosition,
      q1TimeMs: r.sq1TimeMs ?? null,
      q2TimeMs: r.sq2TimeMs ?? null,
      q3TimeMs: r.sq3TimeMs ?? null,
      sector1Ms: r.sqSector1Ms ?? null,
      sector2Ms: r.sqSector2Ms ?? null,
      sector3Ms: r.sqSector3Ms ?? null,
      speedSt: r.sqSpeedSt ?? null,
      driver: r.driver,
    }));
}

export class SessionPageService {
  private races = new RacesService();
  private longRuns = new LongRunsService();
  private sprint = new SprintService();
  private events = new RaceEventsService();
  private strategy = new StrategyService();
  private insights = new StrategyInsightsService();
  private circuits = new CircuitsService();

  async findPage(db: Db, race: RaceRow, circuit: CircuitRow, session: 'race' | 'sprint'): Promise<RacePageResponse | null> {
    const circuitHistory = (await this.circuits.findCircuitDetails(db, circuit.circuitKey))?.history ?? [];
    return session === 'sprint'
      ? this.sprintPage(db, race, circuit, circuitHistory)
      : this.gpPage(db, race, circuit, circuitHistory);
  }

  private async gpPage(
    db: Db, race: RaceRow, circuit: CircuitRow, circuitHistory: RacePageResponse['circuitHistory'],
  ): Promise<RacePageResponse> {
    const [detail, prediction, longRuns, raceControl, overtakes, teamRadio, strategy, insights] = await Promise.all([
      this.races.findDetail(db, race, circuit),
      findPrediction(db, GP, race, circuit),
      this.longRuns.findLongRuns(db, race.id),
      this.events.getRaceControlMessages(db, race.id, 'race'),
      this.events.getOvertakes(db, race.id, 'race'),
      this.events.getTeamRadio(db, race.id, 'race'),
      this.strategy.findStrategy(db, race.id, 'race'),
      this.insights.findInsights(db, race.id, 'race'),
    ]);
    return {
      session: 'race',
      race: detail.race,
      results: detail.results,
      qualifying: detail.qualifying,
      laps: detail.laps,
      prediction: trimPrediction(prediction),
      longRuns,
      events: { raceControlMessages: raceControl, overtakes, teamRadio, strategy, insights },
      circuitHistory,
    };
  }

  private async sprintPage(
    db: Db, race: RaceRow, circuit: CircuitRow, circuitHistory: RacePageResponse['circuitHistory'],
  ): Promise<RacePageResponse | null> {
    const [detail, raceControl, overtakes, teamRadio, strategy, insights] = await Promise.all([
      this.sprint.findDetail(db, race, circuit),
      this.events.getRaceControlMessages(db, race.id, 'sprint'),
      this.events.getOvertakes(db, race.id, 'sprint'),
      this.events.getTeamRadio(db, race.id, 'sprint'),
      this.strategy.findStrategy(db, race.id, 'sprint'),
      this.insights.findInsights(db, race.id, 'sprint'),
    ]);
    if (!detail) return null;
    return {
      session: 'sprint',
      race: detail.race,
      // Raw rows, grid-only placeholders included: a web build from before this shape can still
      // derive the SQ grid. The new loader filters them and reads `qualifying` instead.
      results: detail.results as RaceResult[],
      qualifying: sprintQualifyingGrid(detail.results),
      laps: detail.laps,
      prediction: trimPrediction(detail.prediction),
      longRuns: [],
      events: { raceControlMessages: raceControl, overtakes, teamRadio, strategy, insights },
      circuitHistory,
    };
  }
}
