import type { DriverStanding } from './drivers';
import type { PredictionHistoryItem, PreQualiForecast, PredictionResponse, TitleOddsResponse } from './predictions';
import type { Race, RaceDetailResponse, RaceRecap } from './races';
import type { SeasonSummary } from './seasons';
import type { TeamStanding } from './teams';

// Everything the dashboard renders in one answer: one site→API hop instead of nine.
export interface HomeResponse {
  year: number;
  seasons: SeasonSummary[];
  races: Race[];
  nextRace: Race | null;
  lastRace: Race | null;
  prediction: PredictionResponse | null;
  preQuali: PreQualiForecast | null;
  drivers: DriverStanding[];
  teams: TeamStanding[];
  titleOdds: TitleOddsResponse | null;
  history: PredictionHistoryItem[];
  recap: RaceRecap | null;
  detail: RaceDetailResponse | null;
}
