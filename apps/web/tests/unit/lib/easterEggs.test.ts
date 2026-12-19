import { describe, expect, it } from 'vitest';
import { aprilFoolsLabel, isAprilFools, isStarWarsDay, STAR_WARS_DAY_LINE } from '@/lib/easterEggs/holidays';
import { advanceKonami, KONAMI_SEQUENCE } from '@/lib/easterEggs/konami';
import { shouldRain } from '@/lib/easterEggs/rain';
import { shouldDeploySafetyCar } from '@/lib/easterEggs/safetyCar';
import { vscTriggered } from '@/lib/easterEggs/vsc';

describe('holidays', () => {
  it('marks April 1 and May 4 by UTC calendar day', () => {
    expect(isAprilFools(new Date('2026-04-01T00:00:00Z'))).toBe(true);
    expect(isAprilFools(new Date('2026-04-02T00:00:00Z'))).toBe(false);
    expect(isStarWarsDay(new Date('2026-05-04T12:00:00Z'))).toBe(true);
    expect(isStarWarsDay(new Date('2026-05-05T06:00:00-05:00'))).toBe(false);
  });

  it('swaps the stat label only on April 1', () => {
    expect(aprilFoolsLabel('Win %', new Date('2026-04-01T09:00:00Z'))).toBe('Win % (allegedly)');
    expect(aprilFoolsLabel('Win %', new Date('2026-04-02T09:00:00Z'))).toBe('Win %');
    expect(STAR_WARS_DAY_LINE).toContain('downforce');
  });
});

describe('konami sequence', () => {
  it('walks the sequence and accepts uppercase letters', () => {
    let progress = 0;
    for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'B', 'A']) {
      progress = advanceKonami(progress, key);
    }
    expect(progress).toBe(KONAMI_SEQUENCE.length);
  });

  it('restarts on a new ArrowUp and drops unrelated keys', () => {
    expect(advanceKonami(4, 'ArrowUp')).toBe(1);
    expect(advanceKonami(4, 'x')).toBe(0);
    expect(advanceKonami(0, 'ArrowDown')).toBe(0);
  });
});

describe('rare event rolls', () => {
  it('triggers rain under 2% and the safety car under 1%', () => {
    expect(shouldRain(0)).toBe(true);
    expect(shouldRain(0.019)).toBe(true);
    expect(shouldRain(0.02)).toBe(false);
    expect(shouldDeploySafetyCar(0.009)).toBe(true);
    expect(shouldDeploySafetyCar(0.01)).toBe(false);
  });
});

describe('virtual safety car triple toggle', () => {
  it('triggers only when three toggles land inside the window', () => {
    expect(vscTriggered([], 1000)).toBe(false);
    expect(vscTriggered([1000, 1200], 2400)).toBe(true);
    expect(vscTriggered([1000, 1200], 7000)).toBe(false);
  });
});
