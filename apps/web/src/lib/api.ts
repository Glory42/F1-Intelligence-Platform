import type {
  HomeResponse, PredictionResponse, RaceDetailResponse, DriverDetailResponse, TeamDetailResponse,
  Race, Driver, Team, DriverStanding, TeamStanding, Circuit,
  PredictionHistoryItem, IntelStandingRow, CircuitDetailResponse, RaceControlMessage, RaceOvertake, TeamRadioClip,
  DriverYearStats, TeamYearStats, SeasonSummary,
  SprintPredictionResponse, SprintDetailResponse, ModelInfo, SeasonAccuracy, AccuracyBreakdowns, PreQualiForecast,
  QualityReport, RaceSession, RacePageResponse, StrategyInsightsResponse, StrategyResponse, PitCrewRanking, LongRunRow,
  TitleOddsResponse, TeammateBattle, RacecraftRow, RaceStoryResponse, TelemetryResponse, QualifyingSession,
  HistoryRecords, HistoryMilestones, ConstructorLineage, DriverHistory, TeamHistory, RaceRecap, OnThisDay,
 TeamPitStop, CircuitTelemetry, GlobalSearchResponse, StatusResponse, SitemapResponse,
  HistoryDriverProfile, HistoryConstructorProfile } from '@/types';
import { defaultApiCache, fetchApiCached } from '@/lib/apiCache';
import { isTransientApiStatus, reportApiFailure } from '@/lib/apiFailure';

const API_URL = import.meta.env.PUBLIC_API_URL ?? 'http://localhost:8787';
// A Worker that never answers would hold the render open; timing out degrades the page instead.
const API_TIMEOUT_MS = 5000;

function fetchWithTimeout(url: string): Promise<Response> {
  return fetch(url, { signal: AbortSignal.timeout(API_TIMEOUT_MS) });
}

async function load(path: string): Promise<Response> {
  try {
    return await fetchApiCached(`${API_URL}${path}`, defaultApiCache(), fetchWithTimeout);
  } catch (e) {
    reportApiFailure();
    throw e;
  }
}

// Concurrent reads of the same URL in one render share a request; the entry clears once it settles.
const inFlight = new Map<string, Promise<unknown>>();

async function get<T>(path: string): Promise<T> {
  const pending = inFlight.get(path);
  if (pending) return pending as Promise<T>;
  const request = loadJson<T>(path).finally(() => inFlight.delete(path));
  inFlight.set(path, request);
  return request;
}

async function loadJson<T>(path: string): Promise<T> {
  const res = await load(path);
  if (!res.ok) {
    if (isTransientApiStatus(res.status)) reportApiFailure();
    // The body is never read: cancel it so the connection doesn't stay open.
    res.body?.cancel().catch(() => undefined);
    throw new Error(`API ${res.status}: ${path}`);
  }
  const json = (await res.json()) as { data: T; error: null } | { data: null; error: { message: string } };
  if (json.error) throw new Error(json.error.message);
  return json.data;
}

// Omitted for the GP so existing URLs (and their edge-cache entries) stay unchanged.
function sessionQuery(session: RaceSession): string {
  return session === 'race' ? '' : `?session=${session}`;
}

export const api = {
  // Dashboard: one composed read instead of nine separate ones
  getHome: () => get<HomeResponse>('/api/home'),

  // Predictions
  getModelInfo: () => get<ModelInfo>('/api/predictions/model-info'),
  getUpcomingPrediction: () => get<PredictionResponse>('/api/predictions/upcoming'),
  getUpcomingPreQuali: () => get<PreQualiForecast>('/api/predictions/pre-quali/upcoming'),
  getPredictionByRace: (raceId: number) => get<PredictionResponse>(`/api/predictions/race/${raceId}`),
  getPredictionHistory: (year: number) => get<PredictionHistoryItem[]>(`/api/predictions/history?year=${year}`),
  getPredictionAccuracy: () => get<SeasonAccuracy[]>('/api/predictions/accuracy'),
  getPredictionBreakdowns: (year: number) => get<AccuracyBreakdowns>(`/api/predictions/accuracy/breakdowns?year=${year}`),
  getIntelStandings: (year: number) => get<IntelStandingRow[]>(`/api/predictions/standings?year=${year}`),

  // Races
  getRaces: (year: number, status?: string) => {
    const q = status ? `?year=${year}&status=${status}` : `?year=${year}`;
    return get<Race[]>(`/api/races${q}`);
  },
  getRaceById: (id: number) => get<RaceDetailResponse>(`/api/races/${id}`),
  getRacePage: (id: number, session: RaceSession = 'race') =>
    get<RacePageResponse>(`/api/races/${id}/page?session=${session}`),
  getRaceControlMessages: (raceId: number, session: RaceSession = 'race') =>
    get<RaceControlMessage[]>(`/api/races/${raceId}/race-control${sessionQuery(session)}`),
  getOvertakes: (raceId: number, session: RaceSession = 'race') =>
    get<RaceOvertake[]>(`/api/races/${raceId}/overtakes${sessionQuery(session)}`),
  getTeamRadio: (raceId: number, session: RaceSession = 'race') =>
    get<TeamRadioClip[]>(`/api/races/${raceId}/team-radio${sessionQuery(session)}`),
  getRaceStory: (raceId: number, session: RaceSession = 'race') =>
    get<RaceStoryResponse>(`/api/races/${raceId}/race-story${sessionQuery(session)}`),
  getTelemetry: (raceId: number, session: QualifyingSession, a?: string, b?: string) => {
    const params = new URLSearchParams({ session });
    if (a) params.set('a', a);
    if (b) params.set('b', b);
    return get<TelemetryResponse>(`/api/races/${raceId}/telemetry?${params}`);
  },
  getStrategy: (raceId: number, session: RaceSession = 'race') =>
    get<StrategyResponse>(`/api/races/${raceId}/strategy${sessionQuery(session)}`),
  getStrategyInsights: (raceId: number, session: RaceSession = 'race') =>
    get<StrategyInsightsResponse>(`/api/races/${raceId}/strategy-insights${sessionQuery(session)}`),
  getLongRuns: (raceId: number) => get<LongRunRow[]>(`/api/races/${raceId}/long-runs`),
  getPitCrewRankings: (year: number) => get<PitCrewRanking[]>(`/api/teams/pit-stops?year=${year}`),
  getTeamPitStops: (teamId: number, year: number) => get<TeamPitStop[]>(`/api/teams/${teamId}/pit-stops?year=${year}`),
  getTitleOdds: (year: number) => get<TitleOddsResponse>(`/api/predictions/title-odds?year=${year}`),
  getTeammateBattle: (driverId: number, year: number) =>
    get<TeammateBattle>(`/api/drivers/${driverId}/teammate-battle?year=${year}`),
  getRacecraft: (year: number) => get<RacecraftRow[]>(`/api/drivers/racecraft?year=${year}`),
  // v= sidesteps edge-cached responses from before each history shape changed; bump it with the shape.
  getHistoryRecords: () => get<HistoryRecords>('/api/history/records?v=3'),
  getHistoryDriverProfile: (f1dbId: string) => get<HistoryDriverProfile>(`/api/history/drivers/${encodeURIComponent(f1dbId)}`),
  getHistoryConstructorProfile: (f1dbId: string) => get<HistoryConstructorProfile>(`/api/history/constructors/${encodeURIComponent(f1dbId)}`),
  getHistoryMilestones: () => get<HistoryMilestones>('/api/history/milestones?v=2'),
  getConstructorLineages: () => get<ConstructorLineage[]>('/api/history/lineages?v=2'),
  getOnThisDay: (monthDay: string) => get<OnThisDay>(`/api/history/on-this-day?date=${monthDay}&v=2`),
  getRaceRecap: (raceId: number) => get<RaceRecap>(`/api/races/${raceId}/recap`),
  getDriverHistory: (driverId: number) => get<DriverHistory>(`/api/drivers/${driverId}/history`),
  getTeamHistory: (teamId: number) => get<TeamHistory>(`/api/teams/${teamId}/history`),
  getCircuitDetails: (circuitKey: string) => get<CircuitDetailResponse>(`/api/races/circuit/${circuitKey}`),
  getCircuits: () => get<Circuit[]>('/api/races/circuits'),
  getCircuitTelemetry: (circuitKey: string) => get<CircuitTelemetry | null>(`/api/races/circuit/${circuitKey}/telemetry`),

  // Drivers
  getDrivers: (year: number) => get<Driver[]>(`/api/drivers?year=${year}`),
  getDriverStandings: (year: number) => get<DriverStanding[]>(`/api/drivers/standings?year=${year}`),
  getDriverById: (id: number, year: number) => get<DriverDetailResponse>(`/api/drivers/${id}?year=${year}`),
  getDriverCareer: (id: number) => get<DriverYearStats[]>(`/api/drivers/${id}/career`),

  // Sprint
  getSprintUpcoming: () => get<SprintPredictionResponse>('/api/sprint/upcoming'),
  getSprintByRaceId: (raceId: number) => get<SprintPredictionResponse>(`/api/sprint/race/${raceId}`),
  getSprintDetail: (raceId: number) => get<SprintDetailResponse>(`/api/sprint/race/${raceId}/detail`),

  // Seasons
  getSeasons: () => get<SeasonSummary[]>('/api/seasons'),
  getSitemap: () => get<SitemapResponse>('/api/sitemap'),

  // Search
  getGlobalSearch: () => get<GlobalSearchResponse>('/api/search'),
  getStatus: () => get<StatusResponse>('/api/status'),

  // Teams
  getTeams: (year: number) => get<Team[]>(`/api/teams?year=${year}`),
  getTeamStandings: (year: number) => get<TeamStanding[]>(`/api/teams/standings?year=${year}`),
  getTeamById: (id: number, year: number) => get<TeamDetailResponse>(`/api/teams/${id}?year=${year}`),
  getTeamCareer: (id: number) => get<TeamYearStats[]>(`/api/teams/${id}/career`),

  // Quality (dev-only: see lib/api dev guard)
  getQuality: (year: number) => get<QualityReport>(`/api/quality?year=${year}`),
};
