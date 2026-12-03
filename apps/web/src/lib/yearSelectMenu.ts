// The client router skips an inline script whose text already ran this session, so a cached page seen again
// came back with a dead year menu. This runs from one bundled script on every astro:page-load instead.
type Menu = { root: HTMLElement; button: HTMLElement; panel: HTMLElement; arrow: HTMLElement | null };

const ITEM_SELECTOR = 'a[href], button:not([disabled])';
const menus = new Set<Menu>();

function setOpen({ button, panel, arrow }: Menu, open: boolean): void {
  panel.classList.toggle('hidden', !open);
  button.setAttribute('aria-expanded', String(open));
  if (arrow) arrow.style.transform = open ? 'rotate(180deg)' : '';
}

function items(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(ITEM_SELECTOR));
}

function focusItem(panel: HTMLElement, index: number): void {
  items(panel)[index]?.focus();
}

function closeAll(): void {
  for (const menu of menus) {
    if (menu.panel.isConnected) setOpen(menu, false);
    else menus.delete(menu);
  }
}

let listening = false;

export function initYearSelects(root: ParentNode = document): void {
  if (!listening) {
    document.addEventListener('click', closeAll);
    listening = true;
  }
  for (const el of root.querySelectorAll<HTMLElement>('[data-year-select]')) {
    if (el.dataset.yearSelectReady) continue;
    const button = el.querySelector<HTMLElement>('[data-year-select-button]');
    const panel = el.querySelector<HTMLElement>('[data-year-select-panel]');
    if (!button || !panel) continue;
    el.dataset.yearSelectReady = 'true';
    const menu: Menu = { root: el, button, panel, arrow: el.querySelector<HTMLElement>('[data-year-select-arrow]') };
    menus.add(menu);

    const open = (index = 0) => {
      setOpen(menu, true);
      focusItem(panel, index);
    };

    button.addEventListener('click', (event) => {
      event.stopPropagation();
      if (panel.classList.contains('hidden')) open();
      else setOpen(menu, false);
    });

    button.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        setOpen(menu, false);
      } else if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        open(items(panel).length - 1);
      }
    });

    panel.addEventListener('keydown', (event) => {
      const links = items(panel);
      const index = links.indexOf(document.activeElement as HTMLElement);
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(menu, false);
        button.focus();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        links[(index + delta + links.length) % links.length]?.focus();
      } else if (event.key === 'Home') {
        event.preventDefault();
        links[0]?.focus();
      } else if (event.key === 'End') {
        event.preventDefault();
        links[links.length - 1]?.focus();
      }
    });

    el.addEventListener('focusout', (event) => {
      if (!el.contains(event.relatedTarget as Node | null)) setOpen(menu, false);
    });
  }
}
