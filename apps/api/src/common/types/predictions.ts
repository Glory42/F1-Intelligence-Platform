import type { Circuit } from './circuits';
import type { Driver } from './drivers';
import type { Race } from './races';
import type { Team } from './teams';

export type ModelInfo = {
  gpVersion: string;
  sprintVersion: string;
  // The committed walk-forward scores the Scorecard's drift monitor compares live scores against.
  backtest: BacktestBaseline | null;
};

export type BacktestBaseline = {
  modelVersion: string;
  seasons: Record<string, ForecastScore>;
  allSeasons: ForecastScore;
  tolerance: number;
  minRaces: number;
};

// One feature of a driver's Prediction, for either model. value: the feature in its own units; contribution:
// its term in the driver's log-odds score, so a softmax over the field of the summed contributions is the
// win probability.
export type FeatureTerm = { value: number; contribution: number };

// weighted-v4's (and sprint-v3's) features as data-engine stores them (snake_case keys, the Python names).
export type StoredGpFeatureTerm = FeatureTerm;
export type StoredGpFeatures = Record<string, FeatureTerm>;

export type GpFeatureKey =
  | 'grid'
  | 'qualiPace'
  | 'teamQualiPace'
  | 'driverPoints'
  | 'teammateEdge'
  | 'gridProcessional'
  | 'teamRacePace';

// A version stores the features in its spec, so a legacy Prediction carries six keys, not seven.
// Consumers iterate the keys they get rather than assume the modern set.
export type GpFeatures = Record<string, FeatureTerm>;

// How a Prediction's page presents one feature. importance: the feature's share of the model in %, of the
// fitted |weight per SD| (both models share weighted-v4's weights).
export type FeatureInfo<TKey extends string = string> = {
  key: TKey;
  label: string;
  shortLabel: string;
  importance: number;
};

// GP and sprint predictions share one envelope; each model version names its own feature set.
export type DriverPredictionOf<TFeatures> = {
  driver: Driver;
  winProbability: string;
  predictedPosition: number | null;
  // P(top 3) implied by the win probabilities: GP only, null for sprints and rows written before it.
  podiumProbability: string | null;
  // The same driver's chance in the forecast before qualifying (GP only): how qualifying moved it.
  preQualiProbability: string | null;
  // From the session's qualifying (GP) or sprint qualifying (sprint) sheet.
  gridPosition: number | null;
  features: TFeatures;
};

export type PredictionOf<TFeatures> = {
  race: Race;
  predictedWinner: Driver;
  computedAt: string;
  modelVersion: string;
  // The model's features in display order, as this version stores them.
  featureInfo: FeatureInfo[];
  drivers: DriverPredictionOf<TFeatures>[];
};

export type DriverPrediction = DriverPredictionOf<GpFeatures>;

export type PredictionResponse = PredictionOf<GpFeatures>;

export type PredictionHistoryItem = {
  raceId: number;
  raceName: string;
  raceDate: string;
  roundNumber: number;
  circuit: Circuit;
  predictedWinner: Driver;
  actualWinner: Driver | null;
  winProbability: string;
  correct: boolean | null;
  actualWinnerPredictedPosition: number | null;
  computedAt: string;
  isSprint: boolean;
  // Which model scored it: the Scorecard labels the reduced legacy era from this, not the year.
  modelVersion: string;
};

export type AccuracyBucket = {
  races: number;
  correct: number;
  accuracyPct: number | null;
};

// Every driver's GP win probability in one 10-point band (`from` to `from` + 0.1) and how many of them won.
export type CalibrationBin = {
  from: number;
  predictions: number;
  wins: number;
  probabilitySum: number;
};

// Averaged per race. Brier: Σ over the field of (p − won)², 0 is perfect. Log loss: −ln p(winner).
export type ForecastScore = {
  brier: number;
  logLoss: number;
};

export type SeasonCalibration = {
  races: number;
  // Share of every scored race won from pole: the pole baseline's chance for the pole-sitter.
  poleWinRate: number;
  bins: CalibrationBin[];
  model: ForecastScore;
  pole: ForecastScore;
  uniform: ForecastScore;
};

export type SeasonAccuracy = {
  year: number;
  gp: AccuracyBucket;
  sprint: AccuracyBucket;
  overall: AccuracyBucket;
  // GP model only; null until the season has a completed GP the model scored.
  calibration: SeasonCalibration | null;
};

// One group (a circuit, a pick team, or a pick's grid-slot band). Rates and Brier are null while
// the group is under the minimum sample, so a one-race circuit can't look like a model strength.
export type AccuracyBreakdownRow = {
  key: string;
  label: string;
  races: number;
  hits: number;
  accuracyPct: number | null;
  brier: number | null;
  suppressed: boolean;
};

export type AccuracyBreakdowns = {
  year: number;
  minSample: number;
  circuits: AccuracyBreakdownRow[];
  // The team of the model's predicted winner, not the actual winning team.
  teams: AccuracyBreakdownRow[];
  // The grid slot of the model's predicted winner.
  gridBands: AccuracyBreakdownRow[];
};

export type IntelStandingRow = {
  driver: Driver;
  rawWeightedScore: string;
  winProbability: string;
  predictedPosition: number | null;
  overallScore: number;
  sprintWins: number;
  sprintPodiums: number;
  sprintTotalPoints: string;
  // The driver's GP + sprint season points (driver_season_stats), same convention as DriverSeasonStats.
  championshipPoints: string;
};

type OddsFields = { titleProbability: number; expectedPoints: number; pointsP10: number; pointsP90: number };

export type TitleOddsResponse = {
  afterRound: number;
  // finishes[i] = grand prix finishes in position i + 1 this season: the countback for a tie on points.
  drivers: Array<{ driver: Driver; finishes: number[] } & OddsFields>;
  teams: Array<{ team: Team } & OddsFields>;
  history: Array<{ afterRound: number; driverId: number; titleProbability: number }>;
};

// pre-quali-v1: a GP's forecast before qualifying, over the lineup of the race before it.
export type PreQualiDriver = {
  driver: Driver;
  winProbability: string;
  predictedPosition: number | null;
};

export type PreQualiForecast = {
  race: Race;
  computedAt: string;
  modelVersion: string;
  drivers: PreQualiDriver[];
};
