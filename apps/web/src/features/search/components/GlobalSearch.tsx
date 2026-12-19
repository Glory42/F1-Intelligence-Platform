import { useEffect, useRef, useState } from "react";
import { Command } from "cmdk";
import { Search, Sparkles } from "lucide-react";
import { useGlobalSearch } from "@/features/search/useGlobalSearch";
import { SearchEntityGroups } from "./SearchEntityGroups";
import { SearchPageGroups } from "./SearchPageGroups";
import { matchSearchEgg } from "../searchEggs";
import type { SearchFilter } from "../searchModel";
import { fireConfetti } from "@/lib/easterEggs/confetti";

interface GlobalSearchProps {
  initiallyOpen?: boolean;
}

const FILTERS: SearchFilter[] = ['all', 'drivers', 'teams', 'circuits', 'races', 'pages'];
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

function trapTab(event: KeyboardEvent, panel: HTMLElement): void {
  if (event.key !== 'Tab') return;
  const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
  if (nodes.length === 0) return;
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || !panel.contains(active))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
    event.preventDefault();
    first.focus();
  }
}

export function GlobalSearch({ initiallyOpen = false }: GlobalSearchProps) {
  const { returnFocusRef, isVisible, closing, results, docs, recent, loading, error, retry, close, selectResult } = useGlobalSearch({ initiallyOpen });
  const [activeFilter, setActiveFilter] = useState<SearchFilter>('all');
  const [query, setQuery] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);
  const lastEggRef = useRef<string | null>(null);
  // Empty query is the browse state: only the core entities and recents, never every race or doc.
  const typed = query.trim().length > 0;
  const egg = matchSearchEgg(query);

  useEffect(() => {
    const id = egg?.id ?? null;
    if (egg?.confetti && lastEggRef.current !== id) fireConfetti();
    lastEggRef.current = id;
  }, [egg]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!isVisible || !panel) return;

    const background = Array.from(document.body.children)
      .filter((element): element is HTMLElement => element instanceof HTMLElement && !element.contains(panel));
    background.forEach((element) => element.setAttribute('inert', ''));

    const onKeyDown = (event: KeyboardEvent) => trapTab(event, panel);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      background.forEach((element) => element.removeAttribute('inert'));
      const returnTo = returnFocusRef.current;
      if (returnTo && returnTo !== document.body) returnTo.focus();
    };
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[20vh] sm:pt-[25vh]">
      <div
        className={`search-backdrop absolute inset-0 bg-black/60 backdrop-blur-sm z-0 ${closing ? 'closing' : ''}`}
        aria-hidden="true"
        onClick={close}
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Global search"
        aria-busy={loading || undefined}
        className={`search-panel relative z-10 w-[90vw] max-w-[500px] ${closing ? 'closing' : ''}`}
      >
        <Command
          label="Global Command Menu"
          className="flex w-full flex-col overflow-hidden rounded-xl border border-white/10 bg-background shadow-2xl"
        >
        {/* Search input header */}
        <div className="flex items-center border-b border-white/10 px-3">
          <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
          <Command.Input
            autoFocus
            placeholder="Search drivers, teams, and circuits..."
            onValueChange={setQuery}
            className="flex h-12 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
          />
          <div className="hidden sm:flex items-center gap-1">
            <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border border-white/10 bg-white/5 px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
              <span className="text-xs">ESC</span>
            </kbd>
          </div>
        </div>

        {/* Category Filter Pills (Discover options) */}
        <div className="flex items-center gap-1.5 px-3 py-2 border-b border-white/10 bg-white/[0.01] overflow-x-auto select-none">
          {FILTERS.map((filter) => {
            const active = activeFilter === filter;
            return (
              <button
                key={filter}
                onClick={() => setActiveFilter(filter)}
                aria-pressed={active}
                className={`font-mono text-[8px] tracking-widest uppercase px-2.5 py-1 border transition-colors duration-150 shrink-0 ${
                  active
                    ? 'border-[#a855f7]/60 bg-[#a855f7]/10 text-[#a855f7]'
                    : 'border-white/[0.06] text-muted-foreground hover:text-white hover:bg-white/[0.02]'
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>

        {loading && !error && (
          <p role="status" className="border-b border-white/10 px-3 py-2 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
            Searching…
          </p>
        )}

        {/* Outside Command.List: cmdk's filter would otherwise hide the card. */}
        {egg && (
          <button
            type="button"
            onClick={() => {
              if (egg.href) selectResult({ href: egg.href, label: egg.title, detail: egg.detail });
              else close();
            }}
            className="mx-2 mt-2 flex w-[calc(100%-1rem)] items-center rounded-sm border border-[#a855f7]/25 bg-[#a855f7]/[0.06] px-2 py-2 text-left text-sm transition-colors hover:bg-white/10 focus-visible:bg-white/10"
          >
            <span className="mr-3 flex h-6 w-6 shrink-0 items-center justify-center rounded-sm border border-[#a855f7]/30 bg-[#a855f7]/10 text-[#a855f7]">
              <Sparkles size={12} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-semibold">{egg.title}</span>
              <span className="truncate font-mono text-[9px] text-muted-foreground">{egg.detail}</span>
            </span>
          </button>
        )}

        {error ? (
          <div role="alert" className="p-6 text-center">
            <p className="text-sm text-muted-foreground">Search is unavailable right now.</p>
            <button
              type="button"
              onClick={retry}
              className="mt-3 border border-white/10 px-4 py-1.5 font-mono text-[9px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-white/20 hover:text-foreground"
            >
              Retry
            </button>
          </div>
        ) : (
          <Command.List className="max-h-[300px] overflow-y-auto overflow-x-hidden p-2 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground">
            <Command.Empty className="py-6 text-center text-sm">
              {loading ? "Loading..." : "No results found."}
            </Command.Empty>

            <SearchPageGroups
              docs={docs}
              recent={recent}
              activeFilter={activeFilter}
              showPages={typed}
              showRecent={!typed}
              onSelect={selectResult}
            />

            <SearchEntityGroups
              results={results}
              activeFilter={activeFilter}
              showRaces={typed}
              onSelect={selectResult}
            />
          </Command.List>
        )}
        </Command>
      </div>
    </div>
  );
}
