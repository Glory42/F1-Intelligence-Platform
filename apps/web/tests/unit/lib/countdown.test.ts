// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { countdown, countdownLabel, countdownText, parseCountdownDate, runCountdown } from '@/lib/countdown';

const NOW = new Date('2026-03-01T12:00:00Z');

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('countdown', () => {
  it('splits the gap into days, hours, minutes and seconds', () => {
    expect(countdown(new Date('2026-03-04T15:30:45Z'), NOW)).toEqual({
      days: 3, hours: 3, minutes: 30, seconds: 45, live: false,
    });
  });

  it('is live at or past the target, and for an invalid date', () => {
    expect(countdown(NOW, NOW)).toMatchObject({ live: true });
    expect(countdown(new Date('2026-02-01T00:00:00Z'), NOW)).toMatchObject({ live: true });
    expect(countdown(new Date('nope'), NOW)).toMatchObject({ live: true });
  });

  it('parses a bare date as a local calendar day', () => {
    const parsed = parseCountdownDate('2026-03-04');
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(2);
    expect(parsed.getDate()).toBe(4);
  });
});

describe('countdownLabel', () => {
  it('drops units that are zero and says under way when live', () => {
    expect(countdownText(new Date('2026-03-04T15:30:45Z'), NOW)).toBe('in 3d 03h 30m');
    expect(countdownText(new Date('2026-03-01T15:30:00Z'), NOW)).toBe('in 3h 30m');
    expect(countdownText(new Date('2026-03-01T12:12:00Z'), NOW)).toBe('in 12m');
    expect(countdownText(NOW, NOW)).toBe('under way');
    expect(countdownLabel({ days: 0, hours: 0, minutes: 0, seconds: 5, live: false })).toBe('in 0m');
  });
});

describe('runCountdown', () => {
  it('ticks every interval and stops once live', () => {
    vi.useFakeTimers();
    const target = new Date(Date.now() + 2500);
    const render = vi.fn();

    const stop = runCountdown(target, render, 1000);
    expect(render).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(3000);
    expect(render).toHaveBeenCalledTimes(4);
    expect(render).toHaveBeenLastCalledWith(expect.objectContaining({ live: true }));

    vi.advanceTimersByTime(5000);
    expect(render).toHaveBeenCalledTimes(4);
    stop();
  });

  it('does no work while the tab is hidden and catches up when visible', () => {
    vi.useFakeTimers();
    let hidden = false;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });

    const target = new Date(Date.now() + 60_000);
    const render = vi.fn();
    const stop = runCountdown(target, render, 1000);
    expect(render).toHaveBeenCalledTimes(1);

    hidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(10_000);
    expect(render).toHaveBeenCalledTimes(1);

    hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(render).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(2000);
    expect(render).toHaveBeenCalledTimes(4);
    stop();
  });
});
