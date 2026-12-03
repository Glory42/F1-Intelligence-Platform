import { parseCountdownDate, runCountdown } from '@/lib/countdown';

let stopCountdown: (() => void) | null = null;

export function initRaceCountdown(elementId: string, dateDataKey: string, digitClass: string): void {
  stopCountdown?.();
  stopCountdown = null;
  const el = document.getElementById(elementId);
  if (!el) return;

  const digitsRoot = el.querySelector<HTMLElement>('[data-countdown-digits]');
  const liveLabel = el.querySelector<HTMLElement>('[data-countdown-live]');
  const digits = Array.from(el.querySelectorAll<HTMLElement>(`.${digitClass}`));
  if (digits.length < 4) return;

  stopCountdown = runCountdown(parseCountdownDate(el.dataset[dateDataKey] ?? ''), (value) => {
    digitsRoot?.classList.toggle('hidden', value.live);
    liveLabel?.classList.toggle('hidden', !value.live);
    if (value.live) return;
    [value.days, value.hours, value.minutes, value.seconds]
      .forEach((part, index) => { digits[index].textContent = String(part).padStart(2, '0'); });
  });
}

document.addEventListener('astro:before-swap', () => {
  stopCountdown?.();
  stopCountdown = null;
});

const ACTIVE_TAB_STYLE = 'color:hsl(var(--foreground))';

interface ActiveTabSet {
  syncFromLocation: () => void;
}

// A tab set belongs to one page: the previous page's ResizeObserver would keep a detached
// tablist alive forever, so both are dropped before the router swaps the page.
let activeTabSet: ActiveTabSet | null = null;
const tabObservers = new Set<ResizeObserver>();

function resetTabState(): void {
  tabObservers.forEach((observer) => observer.disconnect());
  tabObservers.clear();
  activeTabSet = null;
}

document.addEventListener('astro:before-swap', resetTabState);
window.addEventListener('popstate', () => activeTabSet?.syncFromLocation());

function moveIndicator(indicator: HTMLElement, tab: HTMLElement, animate: boolean): void {
  if (!animate) indicator.style.transition = 'none';
  indicator.style.width = `${tab.offsetWidth}px`;
  indicator.style.transform = `translateX(${tab.offsetLeft}px)`;
  indicator.style.opacity = '1';
  if (!animate) {
    void indicator.offsetWidth;
    indicator.style.transition = '';
  }
}

function tabIdFromLocation(tabs: HTMLAnchorElement[]): string | undefined {
  const requested = new URL(location.href).searchParams.get('tab');
  return tabs.find((tab) => tab.dataset.tab === requested)?.dataset.tab ?? tabs[0]?.dataset.tab;
}

export function initRaceTabs(tablist: HTMLElement): void {
  const namespace = tablist.dataset.namespace ?? '';
  const tabs = Array.from(tablist.querySelectorAll<HTMLAnchorElement>('.race-tab-btn'));
  if (tabs.length === 0) return;
  const panelIds = new Set(tabs.map((tab) => `${namespace}panel-${tab.dataset.tab}`));
  const indicator = tablist.querySelector<HTMLElement>('[data-tab-indicator]');
  let current = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true') ?? tabs[0];

  // The server underlines the active tab with its own border; once JS runs the sliding indicator takes over.
  const paint = () => tabs.forEach((tab) => tab.setAttribute('style', tab === current ? ACTIVE_TAB_STYLE : ''));

  const activate = (tab: HTMLAnchorElement, push: boolean) => {
    const changed = tab !== current;
    current = tab;
    if (changed) {
      tabs.forEach((candidate) => {
        const active = candidate === tab;
        candidate.setAttribute('aria-selected', String(active));
        candidate.tabIndex = active ? 0 : -1;
      });
      panelIds.forEach((panelId) => {
        const panel = document.getElementById(panelId);
        if (!panel) return;
        const shown = panelId === `${namespace}panel-${tab.dataset.tab}`;
        panel.classList.toggle('hidden', !shown);
        panel.classList.remove('tab-panel-enter');
        if (shown) {
          void panel.offsetWidth;
          panel.classList.add('tab-panel-enter');
        }
      });
      if (indicator) moveIndicator(indicator, tab, true);
      tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    if (push && changed) history.pushState(history.state, '', tab.getAttribute('href'));
  };

  const showFromLocation = () => {
    const id = tabIdFromLocation(tabs);
    const tab = tabs.find((candidate) => candidate.dataset.tab === id) ?? tabs[0];
    activate(tab, false);
  };

  if (indicator) {
    paint();
    moveIndicator(indicator, current, false);
    const observer = new ResizeObserver(() => moveIndicator(indicator, current, false));
    tabObservers.add(observer);
    observer.observe(tablist);
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      activate(tab, true);
    });
    tab.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      event.preventDefault();
      const next = tabs[event.key === 'ArrowRight' ? (i + 1) % tabs.length : (i - 1 + tabs.length) % tabs.length];
      next.focus();
      activate(next, true);
    });
  });

  activeTabSet = { syncFromLocation: showFromLocation };
}
