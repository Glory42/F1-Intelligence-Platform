// UTC dates so every visitor shares the cached page's calendar-day choice.
export function isAprilFools(now: Date = new Date()): boolean {
  return now.getUTCMonth() === 3 && now.getUTCDate() === 1;
}

export function isStarWarsDay(now: Date = new Date()): boolean {
  return now.getUTCMonth() === 4 && now.getUTCDate() === 4;
}

export function aprilFoolsLabel(label: string, now: Date = new Date()): string {
  return isAprilFools(now) ? `${label} (allegedly)` : label;
}

export const STAR_WARS_DAY_LINE = 'May the downforce be with you.';
