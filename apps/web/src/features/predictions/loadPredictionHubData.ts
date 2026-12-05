import { api } from '@/lib/api';
import { seasonYearFrom } from '@/lib/activeSeason';
import { resolveTab } from '@/lib/pageTabs';
import { unwrapSettled } from '@/lib/utils';
import { forecastDrivers, type ForecastDriver } from './currentForecast';
import type {
  AccuracyBreakdowns, IntelStandingRow, ModelInfo, PreQualiForecast, PredictionHistoryItem,
  PredictionResponse, Race, SeasonAccuracy, SeasonSummary, SprintPredictionResponse,
} from '@/types';

export const PREDICTION_TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'scorecard', label: 'Scorecard' },
] as const;

export type PredictionTab = (typeof PREDICTION_TABS)[number]['id'];
export type PredictionPanelKind = 'gp' | 'sprint' | 'pre-quali';

export interface PredictionPanel {
  kind: PredictionPanelKind;
  race: Race;
  drivers: ForecastDriver[];
  modelVersion: string;
}

export interface PredictionHubData {
  tab: PredictionTab;
  year: number;
  seasons: SeasonSummary[];
  // Upcoming, in display order: sprint, grand prix, then the before-qualifying forecast.
  panels: PredictionPanel[];
  standings: IntelStandingRow[];
  modelInfo: ModelInfo | null;
  history: PredictionHistoryItem[];
  seasonAccuracy: SeasonAccuracy[];
  breakdowns: AccuracyBreakdowns | null;
}

function panel(
  kind: PredictionPanelKind,
  source: PredictionResponse | SprintPredictionResponse | PreQualiForecast,
  drivers: ForecastDriver[],
): PredictionPanel {
  return { kind, race: source.race, drivers, modelVersion: source.modelVersion };
}

async function upcomingPanels(): Promise<PredictionPanel[]> {
  const [upcomingResult, preQualiResult] = await Promise.allSettled([
    api.getUpcomingPrediction(),
    api.getUpcomingPreQuali(),
  ]);
  const upcoming = unwrapSettled(upcomingResult, null);
  const preQuali = upcoming ? null : unwrapSettled(preQualiResult, null);

  let upcomingSprint: SprintPredictionResponse | null = null;
  if (upcoming?.race.hasSprint) {
    try { upcomingSprint = await api.getSprintByRaceId(upcoming.race.id); } catch { /* no sprint prediction yet */ }
  } else {
    try { upcomingSprint = await api.getSprintUpcoming(); } catch { /* no sprint prediction yet */ }
  }

  const panels: Array<PredictionPanel | null> = [
    upcomingSprint ? panel('sprint', upcomingSprint, forecastDrivers(upcomingSprint.drivers, () => null)) : null,
    upcoming ? panel('gp', upcoming, forecastDrivers(upcoming.drivers, (d) => d.podiumProbability)) : null,
    preQuali ? panel('pre-quali', preQuali, forecastDrivers(preQuali.drivers, () => null)) : null,
  ];
  return panels.filter((p): p is PredictionPanel => p !== null);
}

export async function loadPredictionHubData(url: URL): Promise<PredictionHubData> {
  const tab = resolveTab(url, PREDICTION_TABS);
  let seasons: SeasonSummary[] = [];
  try { seasons = await api.getSeasons(); } catch { /* no season picker */ }
  const year = seasonYearFrom(url, seasons);

  let standings: IntelStandingRow[] = [];
  let modelInfo: ModelInfo | null = null;
  let history: PredictionHistoryItem[] = [];
  let seasonAccuracy: SeasonAccuracy[] = [];
  let breakdowns: AccuracyBreakdowns | null = null;
  let panels: PredictionPanel[] = [];

  if (tab === 'upcoming') {
    const [standingsResult, modelInfoResult] = await Promise.allSettled([
      api.getIntelStandings(year),
      api.getModelInfo(),
    ]);
    standings = unwrapSettled(standingsResult, []);
    modelInfo = unwrapSettled(modelInfoResult, null);
    panels = await upcomingPanels();
  } else {
    const [historyResult, accuracyResult, breakdownsResult, modelInfoResult] = await Promise.allSettled([
      api.getPredictionHistory(year),
      api.getPredictionAccuracy(),
      api.getPredictionBreakdowns(year),
      api.getModelInfo(),
    ]);
    history = unwrapSettled(historyResult, []);
    seasonAccuracy = unwrapSettled(accuracyResult, []);
    breakdowns = unwrapSettled(breakdownsResult, null);
    modelInfo = unwrapSettled(modelInfoResult, null);
  }

  return { tab, year, seasons, panels, standings, modelInfo, history, seasonAccuracy, breakdowns };
}
