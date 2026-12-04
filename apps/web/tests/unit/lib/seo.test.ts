// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { describe as describePage } from '@/lib/seo';

describe('describePage', () => {
  it('joins the meaningful parts and collapses whitespace', () => {
    expect(describePage('Italian Grand Prix', 2025, '  Max Verstappen won. ', null, undefined))
      .toBe('Italian Grand Prix 2025 Max Verstappen won.');
  });

  it('ends long text on a word boundary within the search-result limit', () => {
    const description = describePage('word '.repeat(40));

    expect(description.length).toBeLessThanOrEqual(156);
    expect(description.endsWith('…')).toBe(true);
    expect(description).not.toContain('wor…');
  });

  it('keeps short text unchanged', () => {
    expect(describePage('Short description.')).toBe('Short description.');
  });
});

import { breadcrumbSchema, driverSchema, sportsEventSchema, teamSchema } from '@/lib/seo';
import type { Driver, Race, Team } from '@/types';

const base = new URL('https://f1.example/');

const race = {
  id: 1,
  name: 'Italian Grand Prix',
  raceDate: '2025-09-07',
  circuit: { name: 'Autodromo Nazionale Monza', city: 'Monza', country: 'Italy' },
} as Race;

const driver = {
  id: 10,
  firstName: 'Max',
  lastName: 'Verstappen',
  fullName: 'Max Verstappen',
  nationality: 'Dutch',
  team: { name: 'Red Bull Racing' },
} as Driver;

const team = { id: 1, name: 'Red Bull Racing' } as Team;

describe('structured data', () => {
  it('marks up a race as a SportsEvent with its circuit', () => {
    const event = sportsEventSchema(race, 2025, base)!;

    expect(event['@type']).toBe('SportsEvent');
    expect(event.name).toBe('Italian Grand Prix 2025');
    expect(event.startDate).toBe('2025-09-07');
    expect(event.url).toBe('https://f1.example/races/1');
    expect(event.location).toMatchObject({
      '@type': 'Place',
      name: 'Autodromo Nazionale Monza',
      address: { addressLocality: 'Monza', addressCountry: 'Italy' },
    });
    expect(sportsEventSchema(null, 2025, base)).toBeNull();
  });

  it('marks up drivers and teams with canonical URLs', () => {
    expect(driverSchema(driver, base)).toMatchObject({
      '@type': 'Person',
      name: 'Max Verstappen',
      nationality: 'Dutch',
      url: 'https://f1.example/drivers/10',
      memberOf: { '@type': 'SportsTeam', name: 'Red Bull Racing' },
    });
    expect(teamSchema(team, base)).toMatchObject({
      '@type': 'SportsTeam',
      name: 'Red Bull Racing',
      sport: 'Formula 1',
      url: 'https://f1.example/teams/1',
    });
    expect(driverSchema(null, base)).toBeNull();
    expect(teamSchema(null, base)).toBeNull();
  });

  it('builds a positioned breadcrumb list ending at the page', () => {
    const crumbs = breadcrumbSchema([
      { name: 'Home', path: '/' },
      { name: 'Races', path: '/races' },
      { name: 'Italian Grand Prix', path: '/races/1' },
    ], base);

    expect(crumbs['@type']).toBe('BreadcrumbList');
    expect(crumbs['@id']).toBe('https://f1.example/races/1#breadcrumb');
    expect(crumbs.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://f1.example/' },
      { '@type': 'ListItem', position: 2, name: 'Races', item: 'https://f1.example/races' },
      { '@type': 'ListItem', position: 3, name: 'Italian Grand Prix', item: 'https://f1.example/races/1' },
    ]);
  });
});
