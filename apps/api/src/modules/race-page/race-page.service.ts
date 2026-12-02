import type { Db } from '../../config/database';
import type { circuits, races } from '../../db/schema';
import { GP } from '../../common/session-kind';
import { findPrediction } from '../../common/session-reads';
import type { RacePagePrediction, RacePageResponse } from '../../common/types';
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

export class RacePageService {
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
      ? this.findSprintPage(db, race, circuit, circuitHistory)
      : this.findGpPage(db, race, circuit, circuitHistory);
  }

  private async findGpPage(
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

  private async findSprintPage(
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
      results: detail.results,
      qualifying: [],
      laps: detail.laps,
      prediction: trimPrediction(detail.prediction),
      longRuns: [],
      events: { raceControlMessages: raceControl, overtakes, teamRadio, strategy, insights },
      circuitHistory,
    };
  }
}
