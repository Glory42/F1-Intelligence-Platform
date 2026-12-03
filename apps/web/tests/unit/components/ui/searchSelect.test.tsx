// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { SearchSelect } from '@/components/ui/search-select';

interface Item {
  id: number;
  name: string;
}

const items: Item[] = [
  { id: 1, name: 'Alpha' },
  { id: 2, name: 'Beta' },
  { id: 3, name: 'Gamma' },
];

function renderSelect(renderTrigger?: (selected: Item | undefined) => ReactNode) {
  const onSelect = vi.fn();
  render(
    <SearchSelect<Item>
      items={items}
      selectedId={1}
      onSelect={onSelect}
      placeholder="Search Item A..."
      getInputLabel={(item) => item.name}
      renderOption={(item) => item.name}
      matches={(item, query) => item.name.toLowerCase().includes(query)}
      noResultsLabel="No items found"
      renderTrigger={renderTrigger}
    />,
  );
  return { onSelect };
}

function activeOption(input: HTMLElement): HTMLElement {
  const id = input.getAttribute('aria-activedescendant');
  if (!id) throw new Error('no active option');
  const option = document.getElementById(id);
  if (!option) throw new Error(`no element for ${id}`);
  return option;
}

describe('SearchSelect with a custom trigger', () => {
  it('opens a labelled combobox with the selected option active', () => {
    const { onSelect } = renderSelect((selected) => <span>Pick: {selected?.name}</span>);

    const trigger = screen.getByRole('button', { name: /Pick: Alpha/ });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    fireEvent.click(trigger);

    const input = screen.getByRole('combobox', { name: 'Search Item A' });
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveFocus();
    expect(screen.getByRole('listbox', { name: 'Search Item A' })).toBeInTheDocument();
    expect(activeOption(input)).toHaveTextContent('Alpha');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('moves the active option with the arrow keys and selects with Enter', () => {
    const { onSelect } = renderSelect((selected) => <span>Pick: {selected?.name}</span>);
    const trigger = screen.getByRole('button', { name: /Pick: Alpha/ });
    fireEvent.click(trigger);
    const input = screen.getByRole('combobox');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(activeOption(input)).toHaveTextContent('Beta');
    fireEvent.keyDown(input, { key: 'End' });
    expect(activeOption(input)).toHaveTextContent('Gamma');
    fireEvent.keyDown(input, { key: 'Home' });
    expect(activeOption(input)).toHaveTextContent('Alpha');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(onSelect).toHaveBeenCalledWith(2);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('filters the options as the visitor types', () => {
    renderSelect((selected) => <span>Pick: {selected?.name}</span>);
    fireEvent.click(screen.getByRole('button', { name: /Pick: Alpha/ }));

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'gam' } });

    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: 'Gamma' })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zzz' } });
    expect(screen.getByRole('status')).toHaveTextContent('No items found');
  });

  it('closes on Escape and returns focus to the trigger', () => {
    renderSelect((selected) => <span>Pick: {selected?.name}</span>);
    const trigger = screen.getByRole('button', { name: /Pick: Alpha/ });
    fireEvent.click(trigger);
    const input = screen.getByRole('combobox');

    fireEvent.keyDown(input, { key: 'Escape' });

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});

describe('SearchSelect as a plain input', () => {
  it('opens on focus and lets arrows plus Enter pick an option', () => {
    const { onSelect } = renderSelect();

    const input = screen.getByRole('combobox', { name: 'Search Item A' });
    expect(input).toHaveAttribute('aria-expanded', 'false');

    fireEvent.focus(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(activeOption(input)).toHaveTextContent('Alpha');

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(activeOption(input)).toHaveTextContent('Beta');

    input.focus();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith(2);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(input).toHaveFocus();
  });
});
