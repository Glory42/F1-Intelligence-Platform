// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { initRouteFocus } from '@/lib/routeFocus';

function renderPage(title: string, heading = 'Page heading'): void {
  document.title = title;
  document.body.innerHTML = `
    <div data-route-announcer aria-live="polite"></div>
    <main id="main" tabindex="-1"><h1 tabindex="-1">${heading}</h1></main>`;
}

function pageLoad(): void {
  document.dispatchEvent(new Event('astro:page-load'));
}

beforeEach(() => {
  window.routeFocusBound = false;
  window.routeNavigated = false;
  window.location.hash = '';
  renderPage('Home | F1');
  initRouteFocus();
});

describe('route focus', () => {
  it('leaves the initial page load alone', () => {
    const heading = document.querySelector('h1')!;
    heading.focus();

    pageLoad();

    expect(document.activeElement).toBe(heading);
    expect(document.querySelector('[data-route-announcer]')!.textContent).toBe('');
  });

  it('focuses the heading and announces the title after a client navigation', () => {
    const heading = document.querySelector('h1')!;

    document.dispatchEvent(new Event('astro:before-swap'));
    renderPage('Drivers | F1', '2026 Drivers');
    pageLoad();

    expect(document.activeElement).toBe(document.querySelector('h1'));
    expect(document.querySelector('h1')!.tabIndex).toBe(-1);
    expect(document.querySelector('[data-route-announcer]')!.textContent).toBe('Drivers | F1');
  });

  it('does not pull focus back from a deep link target', () => {
    window.location.hash = '#results';
    document.dispatchEvent(new Event('astro:before-swap'));
    pageLoad();

    expect(document.activeElement).not.toBe(document.querySelector('h1'));
  });

  it('binds once, so repeated initialisation cannot double-announce', () => {
    initRouteFocus();

    document.dispatchEvent(new Event('astro:before-swap'));
    pageLoad();

    expect(document.activeElement).toBe(document.querySelector('h1'));
  });
});
