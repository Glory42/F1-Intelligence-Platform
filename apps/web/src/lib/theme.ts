import { runThemeTransition } from './themeTransition';

export const THEME_COOKIE = 'theme';

export function currentTheme(): 'light' | 'dark' {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function syncControls(): void {
  const light = currentTheme() === 'light';
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((button) => {
    button.setAttribute('aria-pressed', String(light));
    button.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
  });
}

function setTheme(theme: 'light' | 'dark'): void {
  document.documentElement.dataset.theme = theme;
  document.cookie = `${THEME_COOKIE}=${theme};path=/;max-age=31536000;SameSite=Lax`;
  syncControls();
}

declare global {
  interface Window {
    themeToggleBound?: boolean;
  }
}

// The cookie is applied by BaseLayout's head script before paint; this only flips it and syncs labels.
export function initTheme(): void {
  if (!window.themeToggleBound) {
    window.themeToggleBound = true;
    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest<HTMLElement>('[data-theme-toggle]');
      if (!button) return;
      const next = currentTheme() === 'light' ? 'dark' : 'light';
      runThemeTransition(button, () => setTheme(next));
    });
    document.addEventListener('astro:page-load', syncControls);
  }
  syncControls();
}
