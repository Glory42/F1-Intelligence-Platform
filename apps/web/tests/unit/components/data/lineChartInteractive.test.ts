// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  chartXFor, initLineCharts, playbackSummary, valueAt, type ChartSeriesData,
} from '@/components/data/lineChartInteractive';

const SERIES: ChartSeriesData[] = [
  { id: 10, label: 'VER', color: '#a855f7', points: [[1, 1], [2, 1], [3, 2]] },
  { id: 11, label: 'LEC', color: '#f59e0b', points: [[1, 2], [2, 3], [3, 1]] },
];

function renderChart(): HTMLElement {
  document.body.innerHTML = `
    <div data-line-chart data-interactive="true"
      data-x-min="1" data-x-max="3" data-y-min="1" data-y-max="3"
      data-pad-left="40" data-pad-right="48" data-pad-top="12" data-pad-bottom="28"
      data-width="640" data-height="220" data-suffix="s" data-prefix=""
      data-series='${JSON.stringify(SERIES)}'>
      <div>
        <button type="button" data-series-toggle="10" aria-pressed="true">VER</button>
        <button type="button" data-series-toggle="11" aria-pressed="true">LEC</button>
      </div>
      <svg>
        <g data-series-group="10"></g>
        <g data-series-group="11"></g>
        <line data-hover-line visibility="hidden" />
        <g data-playhead visibility="hidden"><line /><g data-playhead-dots></g></g>
      </svg>
      <div data-chart-tooltip class="hidden"></div>
    </div>`;
  initLineCharts();
  return document.querySelector<HTMLElement>('[data-line-chart]')!;
}

beforeEach(() => {
  window.lineChartPlaybackBound = false;
});

describe('valueAt / playbackSummary / chartXFor', () => {
  it('reads the value at a lap and clamps the chart x scale', () => {
    expect(valueAt(SERIES[0], 2)).toBe(1);
    expect(valueAt(SERIES[0], 99)).toBeNull();
    expect(chartXFor(document.createElement('div'), 1)).toBe(0);
  });

  it('orders the playback summary by position and skips missing cars', () => {
    expect(playbackSummary([
      { code: 'LEC', positions: [2, 3] },
      { code: 'VER', positions: [1, 1] },
      { code: 'TSU', positions: [null, null] },
    ], 2)).toBe('VER P1 · LEC P3');
  });
});

describe('initLineCharts', () => {
  it('toggles a series without touching the text summary', () => {
    const root = renderChart();
    const button = root.querySelector<HTMLButtonElement>('[data-series-toggle="10"]')!;

    button.click();

    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(root.querySelector('g[data-series-group="10"]')?.getAttribute('visibility')).toBe('hidden');

    button.click();
    expect(root.querySelector('g[data-series-group="10"]')?.getAttribute('visibility')).toBe('visible');
  });

  it('moves the playhead and its dots on race-story-lap', () => {
    const root = renderChart();

    document.dispatchEvent(new CustomEvent('race-story-lap', { detail: 2 }));

    const playhead = root.querySelector<SVGGElement>('[data-playhead]')!;
    expect(playhead.hasAttribute('visibility')).toBe(false);
    expect(playhead.querySelector('line')?.getAttribute('x1')).toBe(String(chartXFor(root, 2)));
    expect(playhead.querySelectorAll('[data-playhead-dots] circle')).toHaveLength(2);

    root.querySelector<HTMLButtonElement>('[data-series-toggle="10"]')!.click();
    document.dispatchEvent(new CustomEvent('race-story-lap', { detail: 3 }));
    expect(playhead.querySelectorAll('[data-playhead-dots] circle')).toHaveLength(1);
  });

  it('shows the lap tooltip on hover and hides it on leave', () => {
    const root = renderChart();
    const svg = root.querySelector('svg')!;
    svg.getBoundingClientRect = () => ({
      x: 0, y: 0, left: 0, top: 0, right: 640, bottom: 220, width: 640, height: 220, toJSON: () => ({}),
    });

    svg.dispatchEvent(new MouseEvent('pointermove', { clientX: 320, clientY: 90, bubbles: true }));

    const tooltip = root.querySelector<HTMLElement>('[data-chart-tooltip]')!;
    expect(tooltip.classList.contains('hidden')).toBe(false);
    expect(tooltip.textContent).toContain('VER');
    expect(tooltip.textContent).toContain('s');

    svg.dispatchEvent(new MouseEvent('pointerleave', { bubbles: true }));
    expect(tooltip.classList.contains('hidden')).toBe(true);
  });
});
