import type { Race, SeasonSummary } from '@/types';

export function isSeasonComplete(rounds: Race[], lastRace: Race | null): boolean {
  return lastRace !== null && rounds.length > 0 && rounds.every((race) => race.status === 'completed');
}

export function nextSeasonOf(seasons: SeasonSummary[], year: number): SeasonSummary | null {
  return [...seasons].filter((season) => season.year > year).sort((a, b) => a.year - b.year)[0] ?? null;
}
