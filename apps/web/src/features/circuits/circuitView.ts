import type { CircuitDetailResponse, Race, TrackCategory } from '@/types';
import { isCompleted, remainingRaces } from '@/lib/raceStatus';

export const TRACK_CATEGORY_LABELS: Record<TrackCategory, string> = {
  street: 'Street',
  high_speed: 'High speed',
  high_downforce: 'High downforce',
  balanced: 'Balanced',
};

// The forecast only matters for the circuit that hosts the next race (or the season's last one once it's over).
export function isRaceWeekCircuit(races: Race[], circuitKey: string): boolean {
  const byDate = (a: Race, b: Race) => new Date(a.raceDate).getTime() - new Date(b.raceDate).getTime();
  const upcoming = remainingRaces(races).sort(byDate);
  const lastRun = [...races].filter((r) => isCompleted(r.status)).sort(byDate).at(-1);
  const target = upcoming[0] ?? lastRun ?? [...races].sort(byDate).at(-1);
  return target?.circuit.circuitKey === circuitKey;
}

export type WeatherSplit = { dry: number; mixed: number; wet: number; total: number };

export function weatherSplit({ dry, wet, mixed }: CircuitDetailResponse['weatherStats']): WeatherSplit {
  const total = dry + wet + mixed;
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  return { dry: pct(dry), mixed: pct(mixed), wet: pct(wet), total };
}
