import type { Circuit } from './circuits';
import type { Driver } from './drivers';
import type { Team } from './teams';

// A race as the palette needs it: enough to recognise and open it, no full Race payload.
export type SearchRace = {
  id: number;
  name: string;
  year: number;
  roundNumber: number;
  circuitKey: string;
  circuitName: string;
  winner: { code: string; fullName: string } | null;
};

export type GlobalSearchResponse = {
  drivers: Driver[];
  teams: Team[];
  circuits: Circuit[];
  races: SearchRace[];
};
