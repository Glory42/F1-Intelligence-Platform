import type { Race, SeasonSummary } from '@/types';
import { allRoundsResolved } from '@/lib/raceStatus';

export function isSeasonComplete(rounds: Race[], lastRace: Race | null): boolean {
  return lastRace !== null && allRoundsResolved(rounds);
}

export function nextSeasonOf(seasons: SeasonSummary[], year: number): SeasonSummary | null {
  return [...seasons].filter((season) => season.year > year).sort((a, b) => a.year - b.year)[0] ?? null;
}
