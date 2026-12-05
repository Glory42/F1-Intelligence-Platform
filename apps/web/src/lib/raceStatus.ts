import type { Race } from '@/types';

export type RaceStatus = Race['status'];

// A Race is resolved once it can no longer produce a session: completed or cancelled. "Cancelled"
// is not "pending": treating it as pending is what offered it as the next Race and scored it in
// title contention.
export const isCompleted = (status: RaceStatus | string): boolean => status === 'completed';
export const isCancelled = (status: RaceStatus | string): boolean => status === 'cancelled';
export const isResolved = (status: RaceStatus | string): boolean => isCompleted(status) || isCancelled(status);
export const isPending = (status: RaceStatus | string): boolean => !isResolved(status);

export function remainingRaces<T extends { status: RaceStatus | string }>(races: T[]): T[] {
  return races.filter((race) => isPending(race.status));
}

export function allRoundsResolved(rounds: Array<Pick<Race, 'status'>>): boolean {
  return rounds.length > 0 && rounds.every((race) => isResolved(race.status));
}

// A sprint is still to run until its own session has run; the GP can still be pending after it.
export const SPRINT_STILL_TO_RUN: ReadonlySet<string> = new Set(['scheduled', 'sprint_qualifying_done']);
export const SPRINT_DONE_STATUSES: ReadonlySet<string> = new Set(['sprint_done', 'qualifying_done', 'completed']);
