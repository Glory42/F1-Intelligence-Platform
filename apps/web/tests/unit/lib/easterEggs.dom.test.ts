// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireConfetti } from '@/lib/easterEggs/confetti';
import { logPitWallHint } from '@/lib/easterEggs/consoleHint';
import { initKonami, runKonamiLap } from '@/lib/easterEggs/konami';
import { initLegendAvatars } from '@/lib/easterEggs/legendAvatar';
import { initLogoPitStop } from '@/lib/easterEggs/pitStop';
import { maybeShowRain } from '@/lib/easterEggs/rain';
import { showRadioToast } from '@/lib/easterEggs/radio';
import { maybeDeploySafetyCar } from '@/lib/easterEggs/safetyCar';
import { initTapReveals } from '@/lib/easterEggs/tapReveals';
import { initVscSecret, showVscBanner } from '@/lib/easterEggs/vsc';

function setReducedMotion(matches: boolean): void {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = '';
  Reflect.deleteProperty(window, 'matchMedia');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('radio toast', () => {
  it('creates one toast, reuses it and hides after the duration', () => {
    const toast = showRadioToast('Box box', { sender: 'ENGINEER', durationMs: 1000 });
    expect(toast?.getAttribute('role')).toBe('status');
    expect(toast?.textContent).toContain('ENGINEER');
    expect(toast?.classList.contains('is-visible')).toBe(true);

    const again = showRadioToast('Second message');
    expect(again).toBe(toast);
    expect(document.querySelectorAll('[data-radio-toast]')).toHaveLength(1);
    expect(again?.textContent).toContain('PIT WALL');
    expect(again?.classList.contains('is-visible')).toBe(true);

    vi.advanceTimersByTime(4500);
    expect(again?.classList.contains('is-visible')).toBe(false);
  });
});

describe('confetti', () => {
  it('bursts 56 pieces and removes the host afterwards', () => {
    fireConfetti(document);
    expect(document.querySelectorAll('.egg-confetti i')).toHaveLength(56);
    vi.advanceTimersByTime(2400);
    expect(document.querySelector('.egg-confetti')).toBeNull();
  });

  it('respects prefers-reduced-motion', () => {
    setReducedMotion(true);
    fireConfetti(document);
    expect(document.querySelector('.egg-confetti')).toBeNull();
  });
});

describe('konami code', () => {
  const sequence = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

  it('launches the theme car lap and ignores typing targets and modifiers', () => {
    const rig = document.createElement('div');
    rig.dataset.themeCar = '';
    document.body.append(rig);
    initKonami();

    for (const key of sequence) document.dispatchEvent(new KeyboardEvent('keydown', { key }));
    expect(rig.classList.contains('is-lapping')).toBe(true);
    expect(document.querySelector('[data-radio-toast]')?.textContent).toContain('where did you learn');
    vi.advanceTimersByTime(2200);
    expect(rig.classList.contains('is-lapping')).toBe(false);

    const input = document.createElement('input');
    document.body.append(input);
    for (const key of sequence) input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    expect(rig.classList.contains('is-lapping')).toBe(false);

    for (const key of sequence.slice(0, 2)) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true }));
    }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'b' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(rig.classList.contains('is-lapping')).toBe(false);
  });

  it('shows only the toast under reduced motion', () => {
    setReducedMotion(true);
    const rig = document.createElement('div');
    rig.dataset.themeCar = '';
    document.body.append(rig);
    runKonamiLap();
    expect(rig.classList.contains('is-lapping')).toBe(false);
    expect(document.querySelector('[data-radio-toast]')?.textContent).toContain('Box box');
  });
});

describe('console hint', () => {
  it('prints the pit wall hint with the hidden route clue', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    logPitWallHint();
    expect(log).toHaveBeenCalledOnce();
    expect(String(log.mock.calls[0]?.[2])).toContain('/boxbox');
  });
});

describe('virtual safety car secret', () => {
  it('shows the banner and auto-hides it', () => {
    showVscBanner();
    const banner = document.querySelector('[data-vsc-banner]');
    expect(banner?.getAttribute('role')).toBe('status');
    expect(banner?.classList.contains('is-visible')).toBe(true);
    vi.advanceTimersByTime(4200);
    expect(banner?.classList.contains('is-visible')).toBe(false);
  });

  it('deploys after three clicks on the theme toggle', () => {
    const toggle = document.createElement('button');
    toggle.dataset.themeToggle = '';
    document.body.append(toggle);
    initVscSecret();

    toggle.click();
    toggle.click();
    expect(document.querySelector('[data-vsc-banner]')).toBeNull();
    toggle.click();
    expect(document.querySelector('[data-vsc-banner]')?.classList.contains('is-visible')).toBe(true);
  });
});

describe('rare events', () => {
  it('shows rain under the threshold once and removes it', () => {
    maybeShowRain(() => 0.5);
    expect(document.querySelector('[data-easter-rain]')).toBeNull();

    setReducedMotion(true);
    maybeShowRain(() => 0);
    expect(document.querySelector('[data-easter-rain]')).toBeNull();
    setReducedMotion(false);

    maybeShowRain(() => 0);
    maybeShowRain(() => 0);
    expect(document.querySelectorAll('[data-easter-rain]')).toHaveLength(1);
    expect(document.querySelector('[data-easter-rain]')?.textContent).toContain('Rain');
    vi.advanceTimersByTime(12000);
    expect(document.querySelector('[data-easter-rain]')).toBeNull();
  });

  it('sends the safety car across once unless motion is reduced', () => {
    maybeDeploySafetyCar(() => 0.5);
    expect(document.querySelector('[data-safety-car]')).toBeNull();

    setReducedMotion(true);
    maybeDeploySafetyCar(() => 0);
    expect(document.querySelector('[data-safety-car]')).toBeNull();

    setReducedMotion(false);
    maybeDeploySafetyCar(() => 0);
    maybeDeploySafetyCar(() => 0);
    expect(document.querySelectorAll('[data-safety-car]')).toHaveLength(1);
    expect(document.querySelector('[data-safety-car] svg')).not.toBeNull();
    vi.advanceTimersByTime(8000);
    expect(document.querySelector('[data-safety-car]')).toBeNull();
  });
});

describe('logo pit stop', () => {
  it('needs seven rapid clicks and prevents the seventh navigation', () => {
    const link = document.createElement('a');
    link.dataset.siteLogoLink = '';
    link.innerHTML = '<svg></svg>';
    document.body.append(link);
    initLogoPitStop();

    for (let i = 0; i < 6; i++) {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true });
      link.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
    const seventh = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(seventh);
    expect(seventh.defaultPrevented).toBe(true);
    expect(link.classList.contains('is-pitting')).toBe(true);
    expect(document.querySelector('[data-radio-toast]')?.textContent).toContain('2.3s');

    vi.advanceTimersByTime(2300);
    expect(link.classList.contains('is-pitting')).toBe(false);
  });
});

describe('legend avatar', () => {
  it('flips on the fifth click and reveals the quote', () => {
    const scope = document.createElement('div');
    scope.dataset.legend = '';
    const avatar = document.createElement('button');
    avatar.dataset.legendAvatar = '';
    const quote = document.createElement('div');
    quote.dataset.legendQuote = '';
    scope.append(avatar, quote);
    document.body.append(scope);
    initLegendAvatars();

    for (let i = 0; i < 4; i++) avatar.click();
    expect(quote.classList.contains('is-revealed')).toBe(false);

    avatar.click();
    expect(avatar.classList.contains('is-flipped')).toBe(true);
    expect(quote.classList.contains('is-revealed')).toBe(true);
    vi.advanceTimersByTime(900);
    expect(avatar.classList.contains('is-flipped')).toBe(false);

    scope.click();
    expect(quote.classList.contains('is-revealed')).toBe(true);
  });
});

describe('tap reveals', () => {
  it('opens the footer tower and flashes PURPLE on tap', () => {
    const footer = document.createElement('div');
    footer.className = 'footer-hover';
    const tower = document.createElement('div');
    tower.className = 'footer-tower';
    footer.append(tower);
    const bar = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    bar.setAttribute('class', 'lap-bar-winner');
    document.body.append(footer, bar);
    initTapReveals();

    footer.click();
    expect(footer.classList.contains('is-tower-open')).toBe(true);
    vi.advanceTimersByTime(2600);
    expect(footer.classList.contains('is-tower-open')).toBe(false);

    bar.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(bar.classList.contains('is-purple')).toBe(true);
    vi.advanceTimersByTime(1600);
    expect(bar.classList.contains('is-purple')).toBe(false);
  });
});
