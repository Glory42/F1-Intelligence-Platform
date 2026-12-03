import { playbackSummary, type LapSeriesEntry } from '@/components/data/lineChartInteractive';

export function initPlayback(): void {
  document.querySelectorAll<HTMLElement>('[data-race-playback]').forEach((root) => {
    if (root.dataset.bound === 'true') return;
    root.dataset.bound = 'true';
    const slider = root.querySelector<HTMLInputElement>('[data-lap-slider]');
    const output = root.querySelector<HTMLElement>('[data-lap-output]');
    const summary = root.querySelector<HTMLElement>('[data-lap-summary]');
    const script = root.querySelector<HTMLScriptElement>('script[type="application/json"]');
    if (!slider) return;

    let series: LapSeriesEntry[] = [];
    try {
      series = JSON.parse(script?.textContent ?? '[]') as LapSeriesEntry[];
    } catch {
      series = [];
    }

    const update = () => {
      const lap = Number(slider.value);
      if (output) output.textContent = String(lap);
      if (summary) summary.textContent = playbackSummary(series, lap);
      document.dispatchEvent(new CustomEvent('race-story-lap', { detail: lap }));
    };

    slider.addEventListener('input', update);
    update();
  });
}
