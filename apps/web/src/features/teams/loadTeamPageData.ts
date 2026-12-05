import { api } from '@/lib/api';
import type { YearLink } from '@/lib/careerYear';
import { unwrapSettled } from '@/lib/utils';
import { loadCareerPageData } from '@/features/career/loadCareerPageData';
import type { HeadToHeadRow } from '@/components/data/headToHead';
import type {
  Driver, DriverStanding, PitCrewRanking, TeamDetailResponse, TeamHistory, TeamPitStop, TeamYearStats,
} from '@/types';

export const TEAM_TABS = [
  { id: 'season', label: 'This season' },
  { id: 'pit-crew', label: 'Pit crew' },
  { id: 'history', label: 'History' },
] as const;

export type TeamTab = (typeof TEAM_TABS)[number]['id'];

export interface TeammateHeadToHead {
  left: Driver;
  right: Driver;
  rows: HeadToHeadRow[];
}

export interface TeamPageData {
  tab: TeamTab;
  year: number;
  yearLinks: YearLink[];
  error: string | null;
  career: TeamYearStats[];
  detail: TeamDetailResponse | null;
  headToHead: TeammateHeadToHead | null;
  pitCrewRankings: PitCrewRanking[];
  teamPitStops: TeamPitStop[];
  hasPitCrewData: boolean;
  teamHistory: TeamHistory | null;
}

interface TeamTabData {
  detail: TeamDetailResponse;
  headToHead: TeammateHeadToHead | null;
  pitCrewRankings: PitCrewRanking[];
  teamPitStops: TeamPitStop[];
  teamHistory: TeamHistory | null;
}

const NONE = Promise.resolve(null);

export async function loadTeamPageData(url: URL, teamId: number, now: Date = new Date()): Promise<TeamPageData> {
  const frame = await loadCareerPageData<TeamYearStats, TeamTabData>({
    tabs: TEAM_TABS,
    id: teamId,
    url,
    now,
    fetchCareer: api.getTeamCareer,
    seasonId: (career, year) => career.find((entry) => entry.year === year)?.teamId ?? teamId,
    pathFor: (career, year) => `/teams/${career.find((entry) => entry.year === year)?.teamId ?? teamId}`,
    missingMessage: 'Team has no career records',
    fetchTab: async ({ tab, year, seasonId }) => {
      const [detailResult, standingsResult, rankingsResult, stopsResult, historyResult] = await Promise.allSettled([
        api.getTeamById(teamId, year),
        tab === 'season' ? api.getDriverStandings(year) : NONE,
        tab === 'pit-crew' ? api.getPitCrewRankings(year) : NONE,
        tab === 'pit-crew' ? api.getTeamPitStops(seasonId, year) : NONE,
        tab === 'history' ? api.getTeamHistory(teamId) : NONE,
      ]);
      if (detailResult.status === 'rejected') throw detailResult.reason;
      const detail = detailResult.value;
      return {
        detail,
        headToHead: teammateHeadToHead(detail, unwrapSettled(standingsResult, null) ?? []),
        pitCrewRankings: unwrapSettled(rankingsResult, null) ?? [],
        teamPitStops: unwrapSettled(stopsResult, null) ?? [],
        teamHistory: unwrapSettled(historyResult, null),
      };
    },
  });

  const detail = frame.detail?.detail ?? null;
  const pitCrewRankings = frame.detail?.pitCrewRankings ?? [];
  return {
    tab: frame.tab as TeamTab,
    year: frame.year,
    yearLinks: frame.yearLinks,
    error: frame.error,
    career: frame.career,
    detail,
    headToHead: frame.detail?.headToHead ?? null,
    pitCrewRankings,
    teamPitStops: frame.detail?.teamPitStops ?? [],
    hasPitCrewData: detail ? pitCrewRankings.some((ranking) => ranking.team.id === detail.team.id) : false,
    teamHistory: frame.detail?.teamHistory ?? null,
  };
}

function teammateHeadToHead(detail: TeamDetailResponse, standings: DriverStanding[]): TeammateHeadToHead | null {
  const driverIds = new Set(detail.drivers.map((d) => d.id));
  const [d1, d2] = standings.filter((s) => driverIds.has(s.driver.id));
  if (!d1 || !d2) return null;
  return {
    left: d1.driver,
    right: d2.driver,
    rows: [
      { label: 'Points', v1: Number(d1.stats.championshipPoints), v2: Number(d2.stats.championshipPoints) },
      { label: 'Wins', v1: d1.stats.wins, v2: d2.stats.wins },
      { label: 'Podiums', v1: d1.stats.podiums, v2: d2.stats.podiums },
      { label: 'Poles', v1: d1.stats.poles, v2: d2.stats.poles },
      {
        label: 'Avg Finish', v1: Number(d1.stats.avgFinishPosition ?? 20), v2: Number(d2.stats.avgFinishPosition ?? 20),
        lowerBetter: true, fmt: (v) => `P${Math.round(v)}`,
      },
      { label: 'DNFs', v1: d1.stats.dnfCount, v2: d2.stats.dnfCount, lowerBetter: true },
      { label: 'Races', v1: d1.stats.racesEntered, v2: d2.stats.racesEntered },
    ],
  };
}
