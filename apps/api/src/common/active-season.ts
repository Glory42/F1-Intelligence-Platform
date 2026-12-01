interface SeasonCompletion {
  year: number;
  completedCount: number;
}

// In January the calendar can exist before any race is completed. Keep showing the season that
// actually has results until the new one does. Mirrors apps/web/src/lib/activeSeason.ts.
export function activeSeasonYear(seasons: SeasonCompletion[], now: Date = new Date()): number {
  const current = now.getUTCFullYear();
  const completed = seasons.filter((s) => s.completedCount > 0);
  if (completed.some((s) => s.year === current)) return current;
  return completed.length > 0 ? Math.max(...completed.map((s) => s.year)) : current;
}
