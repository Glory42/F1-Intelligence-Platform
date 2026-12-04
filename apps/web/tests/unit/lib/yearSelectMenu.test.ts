// @vitest-environment jsdom
import { beforeEach, describe, expect, test } from 'vitest';
import { initYearSelects } from '../../../src/lib/yearSelectMenu';

const MENU = `
  <div data-year-select>
    <button type="button" data-year-select-button aria-expanded="false">2023<span data-year-select-arrow>▾</span></button>
    <div data-year-select-panel class="hidden">
      <a href="?year=2022">2022</a><a href="?year=2021">2021</a><a href="?year=2020">2020</a>
    </div>
  </div>`;

const panel = () => document.querySelector<HTMLElement>('[data-year-select-panel]')!;
const button = () => document.querySelector<HTMLButtonElement>('[data-year-select-button]')!;
const isOpen = () => !panel().classList.contains('hidden');
const links = () => Array.from(panel().querySelectorAll<HTMLAnchorElement>('a'));

describe('initYearSelects', () => {
  beforeEach(() => {
    document.body.innerHTML = MENU;
  });

  test('the button opens the menu and a second click closes it', () => {
    initYearSelects();

    button().click();
    expect(isOpen()).toBe(true);
    expect(button().getAttribute('aria-expanded')).toBe('true');

    button().click();
    expect(isOpen()).toBe(false);
    expect(button().getAttribute('aria-expanded')).toBe('false');
  });

  test('a click anywhere else closes it', () => {
    initYearSelects();
    button().click();

    document.body.click();

    expect(isOpen()).toBe(false);
  });

  test('opening moves focus to the first year, and Escape returns it to the button', () => {
    initYearSelects();

    button().click();
    expect(document.activeElement).toBe(links()[0]);

    links()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(button());
    expect(button().getAttribute('aria-expanded')).toBe('false');
  });

  test('arrow keys, Home and End move through the years', () => {
    initYearSelects();
    button().click();

    links()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(links()[1]);

    links()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(document.activeElement).toBe(links()[0]);

    links()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.activeElement).toBe(links()[2]);

    links()[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(document.activeElement).toBe(links()[0]);
  });

  test('the button opens with Enter and focuses the first year', () => {
    initYearSelects();

    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    button().dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(isOpen()).toBe(true);
    expect(document.activeElement).toBe(links()[0]);
  });

  test('leaving the menu focus closes it', () => {
    initYearSelects();
    button().click();
    const outside = document.createElement('button');
    document.body.append(outside);

    links()[0].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }));

    expect(isOpen()).toBe(false);
    outside.remove();
  });

  test('wiring the same page twice leaves one handler, so a click still opens it', () => {
    initYearSelects();
    initYearSelects();

    button().click();

    expect(isOpen()).toBe(true);
  });

  // The client router swaps in fresh markup on every navigation, including a cached page seen before.
  test('a page swapped in after navigation is wired again', () => {
    initYearSelects();
    document.body.innerHTML = MENU;

    initYearSelects();
    button().click();

    expect(isOpen()).toBe(true);
  });
});
