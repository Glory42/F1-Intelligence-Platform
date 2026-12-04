import type { Driver, Race, Team } from '@/types';

const LIMIT = 155;

// Search results truncate around 155–160 characters; end on a word boundary instead of mid-word.
export function describe(...parts: Array<string | number | null | undefined>): string {
  const text = parts.filter((part) => part !== null && part !== undefined && part !== '').join(' ').replace(/\s+/g, ' ').trim();
  if (text.length <= LIMIT) return text;
  const cut = text.slice(0, LIMIT - 1);
  const boundary = cut.lastIndexOf(' ');
  return `${cut.slice(0, boundary > 40 ? boundary : cut.length).trimEnd()}…`;
}


export type JsonLd = Record<string, unknown>;

const absolute = (path: string, base: URL): string => new URL(path, base).toString();

export function sportsEventSchema(race: Race | null | undefined, year: number, base: URL): JsonLd | null {
  if (!race) return null;
  const page = absolute(`/races/${race.id}`, base);
  return {
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    '@id': `${page}#event`,
    name: `${race.name} ${year}`,
    startDate: race.raceDate,
    eventStatus: 'https://schema.org/EventScheduled',
    url: page,
    location: {
      '@type': 'Place',
      name: race.circuit.name,
      address: {
        '@type': 'PostalAddress',
        addressLocality: race.circuit.city,
        addressCountry: race.circuit.country,
      },
    },
  };
}

export function driverSchema(driver: Driver | null | undefined, base: URL): JsonLd | null {
  if (!driver) return null;
  const page = absolute(`/drivers/${driver.id}`, base);
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': page,
    name: driver.fullName,
    givenName: driver.firstName,
    familyName: driver.lastName,
    jobTitle: 'Formula 1 driver',
    url: page,
    ...(driver.nationality ? { nationality: driver.nationality } : {}),
    memberOf: { '@type': 'SportsTeam', name: driver.team.name },
  };
}

export function teamSchema(team: Team | null | undefined, base: URL): JsonLd | null {
  if (!team) return null;
  const page = absolute(`/teams/${team.id}`, base);
  return {
    '@context': 'https://schema.org',
    '@type': 'SportsTeam',
    '@id': page,
    name: team.name,
    url: page,
    sport: 'Formula 1',
  };
}

export function breadcrumbSchema(items: Array<{ name: string; path: string }>, base: URL): JsonLd {
  const page = absolute(items[items.length - 1].path, base);
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    '@id': `${page}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absolute(item.path, base),
    })),
  };
}
