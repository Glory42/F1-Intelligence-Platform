import { raceStatusEnum } from '../db/schema';

export type RaceStatus = (typeof raceStatusEnum.enumValues)[number];

// A Race is resolved once it can no longer produce a session: completed or cancelled. "Cancelled"
// is not "pending": treating it as pending is what made the home page offer it as the next Race.
export const isCompleted = (status: string): boolean => status === 'completed';
export const isCancelled = (status: string): boolean => status === 'cancelled';
export const isResolved = (status: string): boolean => isCompleted(status) || isCancelled(status);
export const isPending = (status: string): boolean => !isResolved(status);

export function remainingRaces<T extends { status: string }>(races: T[]): T[] {
  return races.filter((race) => isPending(race.status));
}

// A Grand Prix has no Prediction until qualifying is in; this forecast stands in for it.
export const BEFORE_QUALIFYING: readonly RaceStatus[] = ['scheduled', 'sprint_qualifying_done', 'sprint_done'];
