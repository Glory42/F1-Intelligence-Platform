import type { SeasonSummary } from '@/types';

// In January the calendar can exist before any race is completed. Keep showing the season that
// actually has results until the new one does.
export function activeSeasonYear(seasons: SeasonSummary[], now: Date = new Date()): number {
  const current = now.getUTCFullYear();
  const completed = seasons.filter((s) => s.completedCount > 0);
  if (completed.some((s) => s.year === current)) return current;
  return completed.length > 0 ? Math.max(...completed.map((s) => s.year)) : current;
}

// The API accepts 1950–2100; anything else falls back to the active season instead of an error page.
export function seasonYearFrom(url: URL, seasons: SeasonSummary[], now: Date = new Date()): number {
  const value = url.searchParams.get('year');
  if (value && /^\d{4}$/.test(value)) {
    const year = Number(value);
    if (year >= 1950 && year <= 2100) return year;
  }
  return activeSeasonYear(seasons, now);
}
