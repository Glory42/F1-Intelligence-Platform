import type { ReactNode } from 'react';
import { ArrowLeftRight, Share2, Zap } from 'lucide-react';
import { CompareModeToggle } from './CompareModeToggle';
import { CompareYearSelect } from './CompareYearSelect';
import { CompareSlotBadge } from './CompareSlotBadge';

interface Side {
  select: ReactNode;
  card: ReactNode;
  name: string | null;
  color: string;
}

interface Props {
  a: Side;
  b: Side;
  years: number[];
  year: number;
  setYear: (year: number) => void;
  isCareer: boolean;
  setIsCareer: (isCareer: boolean) => void;
  onSwap: () => void;
  onShare: () => void;
  status: ReactNode;
  stats: ReactNode;
}

const ACTION = 'inline-flex items-center gap-1.5 border border-white/[0.08] px-2.5 py-1.5 font-mono text-[9px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-white/[0.16] hover:text-foreground';

export function CompareLayout({
  a, b, years, year, setYear, isCareer, setIsCareer, onSwap, onShare, status, stats,
}: Props) {
  return (
    <div className="space-y-6">
      <section className="space-y-3 border border-white/[0.06] bg-black p-4 sm:p-5">
        <div className="grid grid-cols-1 items-center gap-2 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
          <div className="min-w-0">{a.select}</div>
          <span className="text-center font-mono text-[9px] uppercase tracking-widest text-muted-foreground">vs</span>
          <div className="min-w-0">{b.select}</div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
          {!isCareer && (
            <div className="w-full sm:w-40">
              <CompareYearSelect years={years} year={year} setYear={setYear} />
            </div>
          )}
          <CompareModeToggle isCareer={isCareer} setIsCareer={setIsCareer} />
          <div className="ml-auto flex gap-2">
            <button type="button" className={ACTION} onClick={onSwap} title="Swap A and B" aria-label="Swap A and B">
              <ArrowLeftRight size={11} aria-hidden="true" /> Swap
            </button>
            <button type="button" className={ACTION} onClick={onShare} title="Share this comparison" aria-label="Share this comparison">
              <Share2 size={11} aria-hidden="true" /> Share
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(260px,320px)_minmax(0,1fr)]">
        <aside className="space-y-3">
          {a.card}
          {b.card}
        </aside>

        <section className="min-w-0">
          {status ?? (
            <div key="content" className="fade-swap space-y-6 border border-white/[0.06] bg-black p-6">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                <Zap size={11} aria-hidden="true" /> head-to-head comparison
              </div>

              <div className="flex items-center justify-between gap-4 font-mono text-[9px] uppercase tracking-wider text-white/80">
                <span className="flex min-w-0 items-center gap-2">
                  <CompareSlotBadge slot="A" color={a.color} />
                  <span className="truncate">{a.name ?? '-'}</span>
                </span>
                <span className="flex min-w-0 items-center justify-end gap-2">
                  <span className="truncate">{b.name ?? '-'}</span>
                  <CompareSlotBadge slot="B" color={b.color} />
                </span>
              </div>

              <div className="space-y-4">{stats}</div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
