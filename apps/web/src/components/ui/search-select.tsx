/* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- listbox options are driven by the combobox input's aria-activedescendant */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';

interface Props<T extends { id: number }> {
  items: T[];
  selectedId: number;
  onSelect: (id: number) => void;
  placeholder?: string;
  getInputLabel: (item: T) => string;
  renderOption: (item: T) => ReactNode;
  matches: (item: T, query: string) => boolean;
  noResultsLabel: string;
  renderTrigger?: (selected: T | undefined, open: boolean) => ReactNode;
}

const optionId = (prefix: string, id: number) => `${prefix}-option-${id}`;

export function SearchSelect<T extends { id: number }>({
  items,
  selectedId,
  onSelect,
  placeholder = 'Search...',
  getInputLabel,
  renderOption,
  matches,
  noResultsLabel,
  renderTrigger,
}: Props<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedItem = items.find(item => item.id === selectedId);
  const label = placeholder.replace(/\.\.\.$/, '');
  const prefix = useId();
  const listId = `${prefix}-listbox`;

  const filtered = useMemo(() => {
    if (!query) return items;
    const q = query.toLowerCase();
    return items.filter(item => matches(item, q));
  }, [items, query, matches]);
  const activeItem = filtered[activeIndex];

  const ref = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen && selectedItem) {
      setQuery('');
    }
  }, [isOpen, selectedItem]);

  // The trigger's search input is mounted hidden, so autofocus alone cannot reach it on open.
  useEffect(() => {
    if (isOpen && renderTrigger) searchRef.current?.focus();
  }, [isOpen, renderTrigger]);

  function open() {
    setActiveIndex(Math.max(0, items.findIndex(item => item.id === selectedId)));
    setIsOpen(true);
  }

  function close(restoreFocus = false) {
    setIsOpen(false);
    if (restoreFocus && renderTrigger) triggerRef.current?.focus();
  }

  function select(item: T) {
    onSelect(item.id);
    setIsOpen(false);
    setQuery('');
    if (renderTrigger) triggerRef.current?.focus();
  }

  function move(delta: number) {
    if (filtered.length === 0) return;
    setActiveIndex(index => (index + delta + filtered.length) % filtered.length);
  }

  function updateQuery(value: string) {
    setQuery(value);
    setActiveIndex(0);
    setIsOpen(true);
  }

  function onSearchKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      move(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      move(-1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setActiveIndex(filtered.length - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (activeItem) select(activeItem);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      setIsOpen(false);
    }
  }

  function onTriggerKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open();
    } else if (event.key === 'Escape') {
      close();
    }
  }

  const comboboxProps = {
    role: 'combobox' as const,
    'aria-expanded': isOpen,
    'aria-controls': listId,
    'aria-autocomplete': 'list' as const,
    'aria-activedescendant': isOpen && activeItem ? optionId(prefix, activeItem.id) : undefined,
  };

  return (
    <div ref={ref} className="relative w-full">
      {renderTrigger ? (
        <div
          ref={triggerRef}
          role="button"
          tabIndex={0}
          onClick={() => (isOpen ? close(true) : open())}
          onKeyDown={onTriggerKeyDown}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-controls={listId}
          className="block w-full cursor-pointer text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a855f7]"
        >
          {renderTrigger(selectedItem, isOpen)}
        </div>
      ) : (
        <div className="relative">
          <input
            {...comboboxProps}
            type="text"
            value={isOpen ? query : (selectedItem ? getInputLabel(selectedItem) : '')}
            onChange={(e) => updateQuery(e.target.value)}
            onFocus={() => { if (!isOpen) open(); }}
            onKeyDown={onSearchKeyDown}
            placeholder={placeholder}
            aria-label={label}
            className="bg-black border border-white/[0.08] text-white h-9 text-xs font-mono px-3 uppercase tracking-wider focus:outline-none focus:border-[#a855f7]/40 w-full pr-8 cursor-text"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none text-[8px] font-mono select-none">
            {isOpen ? '▲' : '▼'}
          </span>
        </div>
      )}

      {isOpen && (
      <div className="absolute left-0 right-0 top-full mt-1 z-50 max-h-60 overflow-y-auto border border-white/[0.08] bg-black shadow-[0_4px_12px_rgba(0,0,0,0.8)] origin-top">
        {renderTrigger && (
          <div className="sticky top-0 z-10 border-b border-white/[0.06] bg-black p-2">
            <input
              {...comboboxProps}
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => updateQuery(e.target.value)}
              onKeyDown={onSearchKeyDown}
              placeholder={placeholder}
              aria-label={label}
              className="bg-black border border-white/[0.08] text-white h-9 text-xs font-mono px-3 uppercase tracking-wider focus:outline-none focus:border-[#a855f7]/40 w-full"
            />
          </div>
        )}
        {filtered.length > 0 ? (
          <div role="listbox" id={listId} aria-label={label}>
            {filtered.map((item, index) => {
              const selected = item.id === selectedId;
              const active = index === activeIndex;
              return (
                <div
                  key={item.id}
                  id={optionId(prefix, item.id)}
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => select(item)}
                  className={`w-full text-left px-3 py-2 font-mono text-[10px] tracking-wider uppercase border-b border-white/[0.03] last:border-b-0 cursor-pointer transition-colors duration-100 ${
                    active ? 'bg-white/[0.06] text-foreground' : selected ? 'bg-white/[0.02]' : 'text-muted-foreground'
                  } ${selected ? 'text-[#a855f7]' : ''}`}
                >
                  {renderOption(item)}
                </div>
              );
            })}
          </div>
        ) : (
          <div role="status" className="px-3 py-2 font-mono text-[9px] text-muted-foreground uppercase tracking-widest text-center">
            {noResultsLabel}
          </div>
        )}
      </div>
      )}
    </div>
  );
}
