// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { currentTheme, initTheme } from '@/lib/theme';

function renderToggle(): HTMLButtonElement {
  document.body.innerHTML = `
    <button type="button" data-theme-toggle aria-pressed="false" aria-label="Switch to light theme">
      <span class="theme-label-light">Light</span><span class="theme-label-dark">Dark</span>
    </button>
    <a href="#">A link</a>`;
  initTheme();
  return document.querySelector<HTMLButtonElement>('[data-theme-toggle]')!;
}

beforeEach(() => {
  window.themeToggleBound = false;
  document.documentElement.dataset.theme = 'dark';
  document.cookie = 'theme=; path=/; max-age=0';
  document.body.innerHTML = '';
});

describe('theme', () => {
  it('toggles the attribute, the cookie and the control state', () => {
    const button = renderToggle();

    button.click();

    expect(currentTheme()).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.cookie).toContain('theme=light');
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Switch to dark theme');

    button.click();
    expect(currentTheme()).toBe('dark');
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  it('syncs the controls to the theme the head script applied', () => {
    document.documentElement.dataset.theme = 'light';
    const button = renderToggle();

    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe('Switch to dark theme');
  });

  it('ignores clicks outside the toggle', () => {
    renderToggle();

    document.querySelector('a')!.click();

    expect(currentTheme()).toBe('dark');
  });
});
