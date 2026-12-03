// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { initPlayback } from '@/features/races/raceStoryPlayback';

const SERIES = [
  { code: 'LEC', positions: [2, 3, 1] },
  { code: 'VER', positions: [1, 1, 2] },
];

function renderPlayback(): HTMLElement {
  document.body.innerHTML = `
    <div data-race-playback>
      <input data-lap-slider type="range" min="1" max="3" value="1" />
      <output data-lap-output>1</output>
      <p data-lap-summary></p>
      <script type="application/json">${JSON.stringify(SERIES)}</script>
    </div>`;
  initPlayback();
  return document.querySelector<HTMLElement>('[data-race-playback]')!;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('raceStoryPlayback', () => {
  it('updates the readout, the summary and the playhead event on input', () => {
    const root = renderPlayback();
    const events: number[] = [];
    document.addEventListener('race-story-lap', (event) => events.push((event as CustomEvent<number>).detail));

    const slider = root.querySelector<HTMLInputElement>('[data-lap-slider]')!;
    slider.value = '2';
    slider.dispatchEvent(new Event('input'));

    expect(root.querySelector('[data-lap-output]')?.textContent).toBe('2');
    expect(root.querySelector('[data-lap-summary]')?.textContent).toBe('VER P1 · LEC P3');
    expect(events).toContain(2);
  });

  it('survives a missing or malformed series payload', () => {
    document.body.innerHTML = `
      <div data-race-playback>
        <input data-lap-slider type="range" min="1" max="2" value="1" />
        <script type="application/json">not json</script>
      </div>`;
    initPlayback();

    const slider = document.querySelector<HTMLInputElement>('[data-lap-slider]')!;
    slider.value = '2';
    expect(() => slider.dispatchEvent(new Event('input'))).not.toThrow();
  });
});
