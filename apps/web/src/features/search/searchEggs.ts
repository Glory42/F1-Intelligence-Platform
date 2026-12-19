export interface SearchEgg {
  id: string;
  triggers: readonly string[];
  title: string;
  detail: string;
  href?: string;
  confetti?: boolean;
}

const SEARCH_EGGS: readonly SearchEgg[] = [
  {
    id: 'glock',
    triggers: ['is that glock'],
    title: 'Is that Glock?!',
    detail: 'Yes. Yes it is. — Interlagos, 2008, final lap.',
  },
  {
    id: 'boxbox',
    triggers: ['box box', 'boxbox'],
    title: 'Box box, box box.',
    detail: 'Race engineer, probably. Click to report to the pit lane.',
    href: '/boxbox',
  },
  {
    id: 'undercut',
    triggers: ['undercut'],
    title: 'Undercut engaged.',
    detail: 'Run long, stop late, come out in clean air. Click to see the plan.',
    href: '/undercut',
  },
  {
    id: 'drs',
    triggers: ['drs'],
    title: 'DRS enabled.',
    detail: 'Within one second. The flap is open. Click to send it.',
    href: '/drs',
  },
  {
    id: 'el-plan',
    triggers: ['el plan'],
    title: 'El Plan.',
    detail: 'Trust the process. — Fernando Alonso',
  },
  {
    id: 'simply-lovely',
    triggers: ['simply lovely'],
    title: 'Simply lovely.',
    detail: 'Max Verstappen, probably, after a good day at the office.',
  },
  {
    id: 'brawn',
    triggers: ['brawn', 'brawn gp'],
    title: 'Brawn GP: the £1 fairytale',
    detail: '2009: bought for £1, won both titles.',
  },
  {
    id: 'eight-time',
    triggers: ['8 time', '8-time', 'eight time'],
    title: 'Eight-time champion?',
    detail: 'Seven is still the magic number… for now.',
  },
  {
    id: 'dotd',
    triggers: ['dotd', 'driver of the day'],
    title: 'Driver of the Day: you',
    detail: 'P1 in the fan vote. Take a bow.',
    confetti: true,
  },
];

function normalizeQuery(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function matchSearchEgg(query: string): SearchEgg | null {
  const normalized = normalizeQuery(query);
  if (!normalized) return null;
  return SEARCH_EGGS.find((egg) => egg.triggers.includes(normalized)) ?? null;
}
