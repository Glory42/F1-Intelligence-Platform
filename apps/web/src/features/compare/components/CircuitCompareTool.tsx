import { useMemo } from 'react';
import { ArrowLeftRight, Share2 } from 'lucide-react';
import { api } from '@/lib/api';
import { getCountryFlag } from '@/lib/f1/countryFlags';
import { openShareDialog } from '@/components/data/shareDialog';
import { SITE_NAME } from '@/lib/site';
import { SearchSelect } from '@/components/ui/search-select';
import { useCompareController, type CompareLocationAdapter } from '../useCompareController';
import { ComparisonRow } from './ComparisonRow';
import type { Circuit, CircuitDetailResponse } from '@/types';

interface Props {
  circuits: Circuit[];
}

const COLOR_A = '#a855f7';
const COLOR_B = '#f59e0b';

function TextRow({ label, a, b }: { label: string; a: string; b: string }) {
  return (
    <div className="py-3 border-b border-white/[0.04] last:border-b-0">
      <p className="text-center font-mono text-[9px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="mt-1 flex items-start justify-between gap-4 text-[12px]">
        <span className="flex-1 text-right">{a}</span>
        <span className="text-white/20">·</span>
        <span className="flex-1">{b}</span>
      </div>
    </div>
  );
}

function circuitLocationAdapter(circuits: Circuit[]): CompareLocationAdapter {
  const byKey = new Map(circuits.map((circuit) => [circuit.circuitKey, circuit.id]));
  const byId = new Map(circuits.map((circuit) => [circuit.id, circuit.circuitKey]));
  return {
    getSearchParams: () => {
      const params = new URLSearchParams(window.location.search);
      const out = new URLSearchParams();
      const a = byKey.get(params.get('a') ?? '');
      const b = byKey.get(params.get('b') ?? '');
      if (a) out.set('a', String(a));
      if (b) out.set('b', String(b));
      return out;
    },
    getPathname: () => window.location.pathname,
    replaceUrl: (url) => {
      const parsed = new URL(url, window.location.origin);
      const out = new URLSearchParams();
      const a = byId.get(Number(parsed.searchParams.get('a')));
      const b = byId.get(Number(parsed.searchParams.get('b')));
      if (a) out.set('a', a);
      if (b) out.set('b', b);
      window.history.replaceState({}, '', out.toString() ? `${parsed.pathname}?${out}` : parsed.pathname);
    },
  };
}

export function CircuitCompareTool({ circuits }: Props) {
  const adapter = useMemo(() => circuitLocationAdapter(circuits), [circuits]);
  const {
    aId, bId, itemA: circuitA, itemB: circuitB, comparison,
    actions: { setAId, setBId },
  } = useCompareController<Circuit, CircuitDetailResponse, never>({
    years: [new Date().getFullYear()],
    defaultYear: new Date().getFullYear(),
    initialItems: circuits,
    allItems: circuits,
    entityLabel: 'circuits',
    fetchItemsForYear: () => Promise.resolve(circuits),
    fetchDetail: async (id) => {
      const circuit = circuits.find((candidate) => candidate.id === id);
      if (!circuit) throw new Error(`Unknown circuit ${id}`);
      return api.getCircuitDetails(circuit.circuitKey);
    },
    fetchCareer: () => Promise.resolve([]),
  }, adapter);

  const detailA = comparison?.mode === 'season' ? comparison.a : null;
  const detailB = comparison?.mode === 'season' ? comparison.b : null;

  const swap = () => {
    setAId(bId);
    setBId(aId);
  };

  const share = () => {
    if (!circuitA || !circuitB) return;
    openShareDialog({
      title: `${circuitA.name} vs ${circuitB.name} | ${SITE_NAME}`,
      url: window.location.href,
    });
  };

  const number = (value: string | null | undefined) => Number(value ?? 0);
  const statRows = circuitA && circuitB ? [
    { label: 'Laps', a: circuitA.lapCount, b: circuitB.lapCount },
    { label: 'Length', a: number(circuitA.trackLengthKm), b: number(circuitB.trackLengthKm), format: (v: number) => `${v.toFixed(3)} km` },
    { label: 'Corners', a: circuitA.numberOfCorners ?? 0, b: circuitB.numberOfCorners ?? 0, format: (v: number) => (v === 0 ? '-' : String(v)) },
    { label: 'DRS zones', a: circuitA.drsZones ?? 0, b: circuitB.drsZones ?? 0, format: (v: number) => (v === 0 ? '-' : String(v)) },
    { label: 'Overtake rate', a: number(circuitA.overtakeRate) * 100, b: number(circuitB.overtakeRate) * 100, format: (v: number) => `${Math.round(v)}%` },
    { label: 'Safety car chance', a: number(circuitA.scProbability) * 100, b: number(circuitB.scProbability) * 100, format: (v: number) => `${Math.round(v)}%` },
  ] : [];

  const latestWinner = (detail: CircuitDetailResponse | null | undefined) => {
    const latest = detail?.history[0];
    return latest?.winner ? `${latest.winner.fullName} (${latest.year})` : '-';
  };
  const topConstructor = (detail: CircuitDetailResponse | null | undefined) => {
    const top = detail?.dominance.all.constructors[0];
    return top ? `${top.team.name} · ${top.wins}` : '-';
  };
  const topDriver = (detail: CircuitDetailResponse | null | undefined) => {
    const top = detail?.dominance.all.drivers[0];
    return top ? `${top.driver.fullName} · ${top.wins}` : '-';
  };

  const card = (circuit: Circuit, color: string, slot: 'A' | 'B') => (
    <div className="border border-white/[0.06] bg-black p-4" style={{ borderLeft: `3px solid ${color}` }}>
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-xl shrink-0 select-none">{getCountryFlag(circuit.country)}</span>
        <div className="min-w-0">
          <p className="font-mono text-[8px] uppercase tracking-widest text-muted-foreground">Circuit {slot}</p>
          <p className="block font-semibold text-sm truncate">{circuit.name}</p>
          <p className="font-mono text-[9px] text-muted-foreground truncate">{circuit.city}, {circuit.country}</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <section className="space-y-3 border border-white/[0.06] bg-black p-4 sm:p-5">
        <div className="grid grid-cols-1 items-center gap-2 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <div className="min-w-0">
            <SearchSelect<Circuit>
              items={circuits}
              selectedId={aId}
              onSelect={setAId}
              placeholder="Search Circuit A..."
              getInputLabel={(circuit) => circuit.name}
              renderOption={(circuit) => circuit.name}
              matches={(circuit, query) => `${circuit.name} ${circuit.city} ${circuit.country}`.toLowerCase().includes(query)}
              noResultsLabel="No circuits found"
              renderTrigger={(selected) => selected ? card(selected, COLOR_A, 'A') : (
                <div className="border border-white/[0.06] bg-black p-4 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Select circuit A</div>
              )}
            />
          </div>
          <span className="text-center font-mono text-[9px] uppercase tracking-widest text-muted-foreground">vs</span>
          <div className="min-w-0">
            <SearchSelect<Circuit>
              items={circuits}
              selectedId={bId}
              onSelect={setBId}
              placeholder="Search Circuit B..."
              getInputLabel={(circuit) => circuit.name}
              renderOption={(circuit) => circuit.name}
              matches={(circuit, query) => `${circuit.name} ${circuit.city} ${circuit.country}`.toLowerCase().includes(query)}
              noResultsLabel="No circuits found"
              renderTrigger={(selected) => selected ? card(selected, COLOR_B, 'B') : (
                <div className="border border-white/[0.06] bg-black p-4 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Select circuit B</div>
              )}
            />
          </div>
        </div>

        <div className="flex items-center gap-2 border-t border-white/[0.06] pt-3">
          <button
            type="button"
            onClick={swap}
            title="Swap A and B"
            aria-label="Swap A and B"
            className="inline-flex items-center gap-1.5 border border-white/[0.08] px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-white/[0.16] hover:text-foreground"
          >
            <ArrowLeftRight size={11} aria-hidden="true" /> Swap
          </button>
          <button
            type="button"
            onClick={share}
            title="Share this comparison"
            aria-label="Share this comparison"
            className="inline-flex items-center gap-1.5 border border-white/[0.08] px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-white/[0.16] hover:text-foreground"
          >
            <Share2 size={11} aria-hidden="true" /> Share
          </button>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl">
        <div className="space-y-6 border border-white/[0.06] bg-black p-6">
            <div className="flex items-center justify-between gap-4 font-mono text-[9px] uppercase tracking-wider">
              <span className="flex min-w-0 items-center gap-2" style={{ color: COLOR_A }}>
                <span className="border px-1.5 py-0.5" style={{ borderColor: `${COLOR_A}66` }}>A</span>
                <span className="truncate text-white/80">{circuitA?.name ?? '-'}</span>
              </span>
              <span className="flex min-w-0 items-center justify-end gap-2" style={{ color: COLOR_B }}>
                <span className="truncate text-white/80">{circuitB?.name ?? '-'}</span>
                <span className="border px-1.5 py-0.5" style={{ borderColor: `${COLOR_B}66` }}>B</span>
              </span>
            </div>

            <div className="space-y-4">
              {statRows.map((row) => (
                <ComparisonRow
                  key={row.label}
                  label={row.label}
                  valA={row.a}
                  valB={row.b}
                  format={row.format}
                  colorA={COLOR_A}
                  colorB={COLOR_B}
                />
              ))}
            </div>

            <div>
              <p className="mb-1 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">./winners</p>
              <TextRow label="Latest winner" a={latestWinner(detailA)} b={latestWinner(detailB)} />
              <TextRow label="Most wins · constructor" a={topConstructor(detailA)} b={topConstructor(detailB)} />
              <TextRow label="Most wins · driver" a={topDriver(detailA)} b={topDriver(detailB)} />
            </div>
          </div>
      </section>
    </div>
  );
}
