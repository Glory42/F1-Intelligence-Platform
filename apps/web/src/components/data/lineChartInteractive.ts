export interface ChartSeriesData {
  id: string | number;
  label: string;
  color: string;
  points: Array<[number, number | null]>;
}

export interface LapSeriesEntry {
  code: string;
  positions: Array<number | null>;
}

export function valueAt(series: ChartSeriesData, lap: number): number | null {
  const point = series.points.find(([x]) => x === lap);
  return point ? point[1] : null;
}

export function playbackSummary(series: LapSeriesEntry[], lap: number): string {
  return series
    .map((entry) => ({ code: entry.code, position: entry.positions[lap - 1] ?? null }))
    .filter((entry): entry is { code: string; position: number } => entry.position !== null)
    .sort((a, b) => a.position - b.position)
    .map((entry) => `${entry.code} P${entry.position}`)
    .join(' · ');
}

function numberAttr(root: HTMLElement, name: string): number {
  return Number(root.dataset[name] ?? 0);
}

export function chartXFor(root: HTMLElement, lap: number): number {
  const min = numberAttr(root, 'xMin');
  const max = numberAttr(root, 'xMax');
  const padLeft = numberAttr(root, 'padLeft');
  const padRight = numberAttr(root, 'padRight');
  const width = numberAttr(root, 'width');
  if (max === min) return padLeft;
  return padLeft + ((lap - min) / (max - min)) * (width - padLeft - padRight);
}

function lapForX(root: HTMLElement, viewX: number): number {
  const min = numberAttr(root, 'xMin');
  const max = numberAttr(root, 'xMax');
  const padLeft = numberAttr(root, 'padLeft');
  const padRight = numberAttr(root, 'padRight');
  const width = numberAttr(root, 'width');
  const plot = width - padLeft - padRight;
  if (plot <= 0) return min;
  const lap = min + ((viewX - padLeft) / plot) * (max - min);
  return Math.min(max, Math.max(min, Math.round(lap)));
}

function readSeries(root: HTMLElement): ChartSeriesData[] {
  try {
    return JSON.parse(root.dataset.series ?? '[]') as ChartSeriesData[];
  } catch {
    return [];
  }
}

function isHidden(root: HTMLElement, id: string | number): boolean {
  const button = root.querySelector<HTMLButtonElement>(`[data-series-toggle="${id}"]`);
  return button?.getAttribute('aria-pressed') === 'false';
}

function bindToggles(root: HTMLElement): void {
  root.querySelectorAll<HTMLButtonElement>('[data-series-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const shown = button.getAttribute('aria-pressed') !== 'false';
      const next = !shown;
      button.setAttribute('aria-pressed', String(next));
      const id = button.dataset.seriesToggle ?? '';
      root.querySelectorAll(`[data-series-group="${id}"]`).forEach((group) => {
        group.setAttribute('visibility', next ? 'visible' : 'hidden');
      });
    });
  });
}

function formatValue(root: HTMLElement, value: number): string {
  const prefix = root.dataset.prefix ?? '';
  const suffix = root.dataset.suffix ?? '';
  return `${prefix}${Number.isInteger(value) ? value : value.toFixed(1)}${suffix}`;
}

function bindHover(root: HTMLElement): void {
  const svg = root.querySelector<SVGSVGElement>('svg');
  if (!svg) return;
  const tooltip = root.querySelector<HTMLElement>('[data-chart-tooltip]');
  const hoverLine = root.querySelector<SVGLineElement>('[data-hover-line]');

  const move = (event: PointerEvent) => {
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return;
    const viewX = ((event.clientX - rect.left) / rect.width) * numberAttr(root, 'width');
    const lap = lapForX(root, viewX);
    const x = chartXFor(root, lap);

    if (hoverLine) {
      hoverLine.setAttribute('visibility', 'visible');
      hoverLine.setAttribute('x1', String(x));
      hoverLine.setAttribute('x2', String(x));
    }
    if (!tooltip) return;

    const rows = readSeries(root)
      .filter((series) => !isHidden(root, series.id))
      .map((series) => ({ series, value: valueAt(series, lap) }))
      .filter((row): row is { series: ChartSeriesData; value: number } => row.value !== null);

    tooltip.replaceChildren();
    const title = document.createElement('p');
    title.className = 'mb-1 font-mono text-[8px] uppercase tracking-widest text-muted-foreground';
    title.textContent = `Lap ${lap}`;
    tooltip.append(title);
    for (const row of rows) {
      const line = document.createElement('div');
      line.className = 'flex items-center justify-between gap-3 text-[11px]';
      const label = document.createElement('span');
      label.style.color = row.series.color;
      label.textContent = row.series.label;
      const value = document.createElement('span');
      value.className = 'font-mono';
      value.textContent = formatValue(root, row.value);
      line.append(label, value);
      tooltip.append(line);
    }
    const rootLeft = root.getBoundingClientRect().left;
    const left = Math.min(Math.max(event.clientX - rootLeft, 8), root.clientWidth - 130);
    tooltip.style.left = `${left}px`;
    tooltip.classList.remove('hidden');
  };

  const leave = () => {
    tooltip?.classList.add('hidden');
    hoverLine?.setAttribute('visibility', 'hidden');
  };

  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerdown', move);
  svg.addEventListener('pointerleave', leave);
}

function updatePlayhead(root: HTMLElement, lap: number): void {
  const playhead = root.querySelector<SVGGElement>('[data-playhead]');
  if (!playhead) return;
  playhead.removeAttribute('visibility');
  const x = chartXFor(root, lap);
  const line = playhead.querySelector('line');
  if (line) {
    line.setAttribute('x1', String(x));
    line.setAttribute('x2', String(x));
  }

  const dots = playhead.querySelector<SVGGElement>('[data-playhead-dots]');
  if (!dots) return;
  dots.replaceChildren();
  const yMin = numberAttr(root, 'yMin');
  const yMax = numberAttr(root, 'yMax');
  const padTop = numberAttr(root, 'padTop');
  const padBottom = numberAttr(root, 'padBottom');
  const height = numberAttr(root, 'height');
  for (const series of readSeries(root)) {
    if (isHidden(root, series.id)) continue;
    const value = valueAt(series, lap);
    if (value === null || yMax === yMin) continue;
    const cy = padTop + ((value - yMin) / (yMax - yMin)) * (height - padTop - padBottom);
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', String(x));
    circle.setAttribute('cy', String(cy));
    circle.setAttribute('r', '3');
    circle.setAttribute('fill', series.color);
    dots.append(circle);
  }
}

declare global {
  interface Window {
    lineChartPlaybackBound?: boolean;
  }
}

function bindPlayback(): void {
  if (window.lineChartPlaybackBound) return;
  window.lineChartPlaybackBound = true;
  document.addEventListener('race-story-lap', (event) => {
    const lap = Number((event as CustomEvent<number>).detail);
    if (!Number.isFinite(lap)) return;
    document.querySelectorAll<HTMLElement>('[data-line-chart][data-interactive="true"]').forEach((root) => {
      updatePlayhead(root, lap);
    });
  });
}

export function initLineCharts(): void {
  document.querySelectorAll<HTMLElement>('[data-line-chart][data-interactive="true"]').forEach((root) => {
    if (root.dataset.bound === 'true') return;
    root.dataset.bound = 'true';
    bindToggles(root);
    bindHover(root);
  });
  bindPlayback();
}
