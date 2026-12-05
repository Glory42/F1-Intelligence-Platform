import type { CircuitHistoryItem } from './circuits';
import type { Driver } from './drivers';
import type { RaceControlMessage, RaceOvertake, TeamRadioClip } from './race-events';
import type {
  LapSummary, LongRunRow, QualifyingResult, Race, RaceResult, RaceSession,
} from './races';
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

// One page shape for both sessions: `qualifying` is the GP sheet or the sprint's SQ grid, already
// normalised. Sprint `results` may still carry grid-only rows for a web build from before this shape.
export type RacePageResponse = {
  session: RaceSession;
  race: Race;
  results: RaceResult[];
  qualifying: QualifyingResult[];
  laps: LapSummary[];
  prediction: RacePagePrediction | null;
  longRuns: LongRunRow[];
  events: RacePageEvents;
  circuitHistory: CircuitHistoryItem[];
};
