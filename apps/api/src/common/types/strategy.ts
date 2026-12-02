import type { Team } from './teams';

export type TyreStint = {
  stintNumber: number;
  compound: string | null;
  lapStart: number | null;
  lapEnd: number | null;
  tyreAgeAtStart: number | null;
};

export type PitStop = { lapNumber: number; pitLaneMs: number | null; stationaryMs: number | null };

// The strategy tab draws the code, name and team colour/name: no photo or career fields, which keeps
// a full grid's stints inside the 15 KB egress budget.
export type StrategyDriver = {
  id: number;
  code: string;
  fullName: string;
  team: { id: number; teamKey: string; name: string };
};

export type DriverStrategy = { driver: StrategyDriver; finishPosition: number | null; stints: TyreStint[]; pitStops: PitStop[] };

// 'openf1' = recorded stints (OpenF1 from 2023, FastF1 before); 'derived' = reconstructed from accurate lap_times only, so gaps
// around pit laps are expected; 'none' = no tyre data at all.
export type StrategyResponse = { source: 'openf1' | 'derived' | 'none'; drivers: DriverStrategy[] };

// Fuel-corrected time lost per lap of tyre age, pooled over a team's stints on one compound.
export type TyreDegradation = {
  team: Team;
  compound: string;
  msPerLap: number;
  laps: number;
  stints: number;
  // Time lost to a new set at each tyre age (3-lap buckets).
  points: Array<{ tyreAge: number; lossMs: number }>;
};

// Two cars nose to tail (≤ 3 s, adjacent) stopping 1–5 laps apart; the first to stop is the attacker. Drivers by id:
// the race page already holds them. Gaps are the attacker's time behind (negative = ahead); null once lapped.
export type PitBattle = {
  attackerId: number;
  defenderId: number;
  attackerLap: number;
  defenderLap: number;
  gapBeforeMs: number;
  gapAfterMs: number | null;
  outcome: 'undercut' | 'overcut' | 'held' | 'sc-assisted';
};

export type StrategyInsightsResponse = { degradation: TyreDegradation[]; pitBattles: PitBattle[] };
