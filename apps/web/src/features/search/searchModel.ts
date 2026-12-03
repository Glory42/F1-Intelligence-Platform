export type SearchFilter = 'all' | 'drivers' | 'teams' | 'circuits' | 'races' | 'pages';

export type SearchSelection = { href: string; label: string; detail?: string };

export type SearchDoc = { slug: string; title: string; description: string };

export type SearchLink = { href: string; label: string; detail: string };

// Static destinations that are not API entities; the palette folds them into its "pages" group.
export const HISTORY_LINKS: SearchLink[] = [
  { href: '/history?tab=records', label: 'History records', detail: 'All-time wins, titles, poles and rate leaderboards' },
  { href: '/history?tab=milestones', label: 'History milestones', detail: 'Youngest and oldest record holders' },
  { href: '/history?tab=on-this-day', label: 'On this day', detail: "F1 history for today's date" },
  { href: '/history?tab=lineage', label: 'Team lineage', detail: 'Constructor family trees' },
];

export const SEARCH_ITEM_CLASS =
  'relative flex cursor-pointer select-none items-center rounded-sm px-2 py-2 text-sm outline-none data-[selected=true]:bg-white/10 data-[selected=true]:text-accent-foreground data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50';
