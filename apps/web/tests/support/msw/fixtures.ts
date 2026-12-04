import type { Driver, Team, Circuit, GlobalSearchResponse, SearchRace } from '@/types';

export const team: Team = {
  id: 1, seasonId: 2025, teamKey: 'red-bull', name: 'Red Bull Racing', nationality: 'Austrian',
};

export const teamB: Team = {
  id: 2, seasonId: 2025, teamKey: 'ferrari', name: 'Ferrari', nationality: 'Italian',
};

export const driver: Driver = {
  id: 10, seasonId: 2025, teamId: 1, driverNumber: 1, code: 'VER',
  firstName: 'Max', lastName: 'Verstappen', fullName: 'Max Verstappen',
  nationality: 'Dutch', headshotUrl: null, team,
};

export const driverB: Driver = {
  id: 11, seasonId: 2025, teamId: 2, driverNumber: 16, code: 'LEC',
  firstName: 'Charles', lastName: 'Leclerc', fullName: 'Charles Leclerc',
  nationality: 'Monegasque', headshotUrl: null, team: teamB,
};

export const circuit: Circuit = {
  id: 5, circuitKey: 'monza', name: 'Autodromo Nazionale Monza', country: 'Italy', city: 'Monza',
  lapCount: 53, trackLengthKm: '5.793', overtakeRate: '0.850',
  numberOfCorners: 11, drsZones: 2, scProbability: '0.300', trackCategory: 'high_speed', imageUrl: null,
};

export const searchRace: SearchRace = {
  id: 1, name: 'Italian Grand Prix', year: 2025, roundNumber: 16,
  circuitKey: 'monza', circuitName: 'Autodromo Nazionale Monza',
  winner: { code: 'VER', fullName: 'Max Verstappen' },
};

export const globalSearchResponse: GlobalSearchResponse = {
  drivers: [driver], teams: [teamB], circuits: [circuit], races: [searchRace],
};
