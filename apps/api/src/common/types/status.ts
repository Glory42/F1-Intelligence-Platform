export type StatusSeason = {
  year: number;
  races: number;
  completed: number;
  withResults: number;
  withQualifying: number;
  withPredictions: number;
  resultsMissing: number;
  qualifyingMissing: number;
  predictionsMissing: number;
  accuracyComputedAt: string | null;
};

export type StatusLastRace = {
  id: number;
  name: string;
  year: number;
  roundNumber: number;
  raceDate: string;
  status: string;
};

// Public ops view: coverage and freshness only, never quality-audit tables or secrets.
export type StatusResponse = {
  generatedAt: string;
  standingsUpdatedAt: string | null;
  lastRace: StatusLastRace | null;
  seasons: StatusSeason[];
};
