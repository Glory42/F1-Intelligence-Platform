import type { CircuitHistoryItem } from './circuits';
import type { Driver } from './drivers';
import type { RaceControlMessage, RaceOvertake, TeamRadioClip } from './race-events';
import type {
  LapSummary, LongRunRow, QualifyingResult, Race, RaceResult, RaceSession,
} from './races';
import type { SprintResult } from './sprint';
import type { StrategyInsightsResponse, StrategyResponse } from './strategy';

export type RacePagePredictionRow = {
  driver: Driver;
  winProbability: string;
  predictedPosition: number | null;
};

// Trimmed to what the page draws: feature rows belong to the prediction pages.
export type RacePagePrediction = {
  predictedWinner: Driver;
  drivers: RacePagePredictionRow[];
};

export type RacePageEvents = {
  raceControlMessages: RaceControlMessage[];
  overtakes: RaceOvertake[];
  teamRadio: TeamRadioClip[];
  strategy: StrategyResponse | null;
  insights: StrategyInsightsResponse | null;
};

type RacePageBase = {
  race: Race;
  laps: LapSummary[];
  prediction: RacePagePrediction | null;
  events: RacePageEvents;
  circuitHistory: CircuitHistoryItem[];
};

export type RacePageResponse =
  | (RacePageBase & {
      session: 'race';
      results: RaceResult[];
      qualifying: QualifyingResult[];
      longRuns: LongRunRow[];
    })
  | (RacePageBase & {
      session: 'sprint';
      // Raw sprint rows (grid-only rows included): the page derives its SQ grid from them.
      results: SprintResult[];
      qualifying: [];
      longRuns: [];
    });
