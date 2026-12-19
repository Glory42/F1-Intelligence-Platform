// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { initGlobalEasterEggs } from '@/lib/easterEggs';

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '';
  window.easterEggsBound = false;
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('binds once, logs the hint and rolls rare events on page load', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(Math, 'random').mockReturnValue(0);

  initGlobalEasterEggs();
  expect(window.easterEggsBound).toBe(true);
  expect(log).toHaveBeenCalledOnce();

  document.dispatchEvent(new Event('astro:page-load'));
  expect(document.querySelector('[data-easter-rain]')).not.toBeNull();
  expect(document.querySelector('[data-safety-car]')).not.toBeNull();

  initGlobalEasterEggs();
  expect(log).toHaveBeenCalledOnce();

  vi.advanceTimersByTime(12000);
  expect(document.querySelector('[data-easter-rain]')).toBeNull();
  expect(document.querySelector('[data-safety-car]')).toBeNull();
});
