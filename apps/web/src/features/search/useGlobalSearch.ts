import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { GlobalSearchResponse } from "@/types";
import type { SearchDoc, SearchSelection } from "./searchModel";

const EMPTY_RESULTS: GlobalSearchResponse = { drivers: [], teams: [], circuits: [], races: [] };
const RECENT_KEY = 'f1-recent-searches';
const RECENT_LIMIT = 5;

export interface GlobalSearchOptions {
  initiallyOpen?: boolean;
}

function isSelection(value: unknown): value is SearchSelection {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Partial<SearchSelection>;
  return typeof item.href === 'string' && typeof item.label === 'string'
    && (item.detail === undefined || typeof item.detail === 'string');
}

function readRecent(): SearchSelection[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isSelection).slice(0, RECENT_LIMIT) : [];
  } catch {
    return [];
  }
}

function writeRecent(items: SearchSelection[]): void {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(items));
  } catch {
    // Private mode: recents are a convenience, not a requirement.
  }
}

async function fetchDocs(): Promise<SearchDoc[]> {
  const response = await fetch('/search-docs.json');
  if (!response.ok) throw new Error(`docs index ${response.status}`);
  return await response.json() as SearchDoc[];
}

export function useGlobalSearch({ initiallyOpen = false }: GlobalSearchOptions = {}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [closing, setClosing] = useState(false);
  const [results, setResults] = useState<GlobalSearchResponse>(EMPTY_RESULTS);
  const [docs, setDocs] = useState<SearchDoc[]>([]);
  const [recent, setRecent] = useState<SearchSelection[]>(readRecent);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const openRef = useRef(open);
  openRef.current = open;
  // Captured before the palette mounts: cmdk's autoFocus replaces activeElement straight away.
  const returnFocusRef = useRef<HTMLElement | null>(null);
  // The lazy loader mounts the palette alread-open, so the first render is the last chance to see the trigger.
  if (initiallyOpen && returnFocusRef.current === null && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
    returnFocusRef.current = document.activeElement;
  }

  function openPalette() {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOpen(true);
  }

  function close() {
    setClosing(true);
    setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 160);
  }

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        if (openRef.current) {
          close();
        } else {
          openPalette();
        }
      } else if (e.key === "Escape" && openRef.current) {
        close();
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  useEffect(() => {
    const handleOpen = () => openPalette();
    window.addEventListener("open-global-search", handleOpen);
    return () => window.removeEventListener("open-global-search", handleOpen);
  }, []);

  useEffect(() => {
    if (!open || hasFetched) return;
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(false);
      const [data, docsResult] = await Promise.allSettled([api.getGlobalSearch(), fetchDocs()]);
      if (cancelled) return;
      // The palette is still usable without the docs index: only the API index blocks it.
      if (data.status === 'fulfilled') {
        setResults(data.value);
        setHasFetched(true);
      } else {
        setError(true);
      }
      if (docsResult.status === 'fulfilled') setDocs(docsResult.value);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [open, hasFetched, attempt]);

  function retry() {
    setAttempt((value) => value + 1);
  }

  function selectResult(selection: SearchSelection) {
    const next = [selection, ...recent.filter((item) => item.href !== selection.href)].slice(0, RECENT_LIMIT);
    setRecent(next);
    writeRecent(next);
    window.location.assign(selection.href);
    setTimeout(() => setOpen(false), 100);
  }

  return {
    returnFocusRef,
    isVisible: open || closing,
    closing,
    results,
    docs,
    recent,
    loading,
    error,
    retry,
    close,
    selectResult,
  };
}
