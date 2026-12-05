import { resolveCareerYear, type YearLink } from '@/lib/careerYear';
import { resolveTab, seasonTabHref, type PageTab } from '@/lib/pageTabs';

export interface CareerPageFrame<TYearStats extends { year: number }, TDetail> {
  tab: string;
  year: number;
  yearLinks: YearLink[];
  career: TYearStats[];
  detail: TDetail | null;
  error: string | null;
}

export interface CareerPageSpec<TYearStats extends { year: number }, TDetail> {
  tabs: readonly PageTab<string>[];
  id: number;
  url: URL;
  now: Date;
  fetchCareer: (id: number) => Promise<TYearStats[]>;
  // Driver/team ids are season-scoped: resolve the id the selected Season used.
  seasonId: (career: TYearStats[], year: number) => number;
  pathFor: (career: TYearStats[], year: number) => string;
  fetchTab: (ctx: { tab: string; year: number; seasonId: number }) => Promise<TDetail>;
  missingMessage: string;
}

function messageOf(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function linksFor<TYearStats extends { year: number }, TDetail>(
  spec: CareerPageSpec<TYearStats, TDetail>,
  career: TYearStats[],
  tab: string,
): YearLink[] {
  return career.map((entry) => ({
    year: entry.year,
    href: seasonTabHref(spec.url, spec.tabs, tab, entry.year, spec.pathFor(career, entry.year)),
  }));
}

// The frame both career pages share: tab, requested Season, career list, year links, the active tab's
// data and one failure path. Each page supplies only its fetches and season-scoped path.
export async function loadCareerPageData<TYearStats extends { year: number }, TDetail>(
  spec: CareerPageSpec<TYearStats, TDetail>,
): Promise<CareerPageFrame<TYearStats, TDetail>> {
  const tab = resolveTab(spec.url, spec.tabs);
  const requested = spec.url.searchParams.get('year');
  const fallbackYear = Number(requested ?? spec.now.getFullYear());

  let career: TYearStats[];
  try {
    career = await spec.fetchCareer(spec.id);
  } catch (error) {
    return { tab, year: fallbackYear, yearLinks: [], career: [], detail: null, error: messageOf(error, spec.missingMessage) };
  }

  const year = resolveCareerYear(career.map((entry) => entry.year), requested ? Number(requested) : null, spec.now.getFullYear());
  if (year == null) {
    return { tab, year: fallbackYear, yearLinks: linksFor(spec, career, tab), career, detail: null, error: spec.missingMessage };
  }

  const yearLinks = linksFor(spec, career, tab);
  try {
    const detail = await spec.fetchTab({ tab, year, seasonId: spec.seasonId(career, year) });
    return { tab, year, yearLinks, career, detail, error: null };
  } catch (error) {
    return { tab, year, yearLinks, career, detail: null, error: messageOf(error, spec.missingMessage) };
  }
}
