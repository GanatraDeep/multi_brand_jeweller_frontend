import { Check, ChevronDown, Search, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { cx } from './ui';

export interface FilterOption {
  value: string;
  label: string;
  count?: number;
}

/** Dropdown filter for list pages. Long lists get a search box; the first row always means "no filter". */
export function FilterSelect({
  label,
  allLabel,
  value,
  options,
  onChange,
  align = 'left',
  className,
}: {
  label: string;
  allLabel: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
  align?: 'left' | 'right';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const searchable = options.length > 8;
  const q = query.trim().toLowerCase();
  const rows: FilterOption[] = q
    ? options.filter((o) => o.label.toLowerCase().includes(q))
    : [{ value: '', label: allLabel }, ...options];
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  useEffect(() => {
    if (open) (search.current ?? list.current)?.focus();
  }, [open]);
  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const show = () => {
    setQuery('');
    setActive(Math.max(0, options.findIndex((o) => o.value === value) + 1));
    setOpen(true);
  };
  const pick = (next: string) => {
    onChange(next);
    setOpen(false);
    trigger.current?.focus();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    e.stopPropagation(); // a focused row sits inside the list, which listens too
    if (e.key === 'ArrowDown') setActive((i) => Math.min(i + 1, rows.length - 1));
    else if (e.key === 'ArrowUp') setActive((i) => Math.max(i - 1, 0));
    else if (e.key === 'Enter') rows[active] && pick(rows[active].value);
    else if (e.key === 'Escape') {
      setOpen(false);
      trigger.current?.focus();
    } else {
      if (e.key === 'Tab') setOpen(false);
      return;
    }
    e.preventDefault();
  };
  // Focus stays on the search box (or the list itself); the highlighted row is announced from there.
  const keyboard = {
    onKeyDown,
    'aria-controls': `${id}-list`,
    'aria-activedescendant': rows[active] && `${id}-${active}`,
  };

  return (
    <div ref={root} className={cx('relative', className)}>
      <button
        ref={trigger}
        type="button"
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (open || e.key !== 'ArrowDown') return;
          e.preventDefault();
          show();
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current?.label ?? allLabel}`}
        className={cx(
          'flex h-10 w-full items-center gap-2 rounded-xl border pr-9 pl-3 text-left text-sm transition focus-visible:ring-4 focus-visible:ring-gold-100 focus-visible:outline-none',
          current
            ? 'border-gold-400 bg-gold-50 font-medium text-ink-900'
            : 'border-ink-200 bg-white text-ink-700 hover:border-ink-300',
          open && 'border-gold-400 ring-4 ring-gold-100',
        )}
      >
        <span className="truncate">{current?.label ?? allLabel}</span>
        {!current && (
          <ChevronDown
            className={cx('absolute right-3 size-4 text-ink-400 transition-transform', open && 'rotate-180')}
          />
        )}
      </button>
      {current && (
        <button
          type="button"
          onClick={() => pick('')}
          aria-label={`Clear ${label.toLowerCase()} filter`}
          className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-lg text-ink-500 transition hover:bg-gold-100 hover:text-ink-900"
        >
          <X className="size-4" />
        </button>
      )}
      {open && (
        <div
          className={cx(
            'absolute z-40 mt-2 overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-pop',
            align === 'right' ? 'right-0' : 'left-0',
            searchable ? 'w-72' : 'w-full min-w-44',
          )}
        >
          {searchable && (
            <div className="relative border-b border-ink-100">
              <Search className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-400" />
              <input
                {...keyboard}
                ref={search}
                role="combobox"
                aria-expanded
                aria-label={`Search ${label.toLowerCase()}`}
                className="h-11 w-full bg-transparent pr-4 pl-10 text-sm placeholder:text-ink-400 focus:outline-none"
                placeholder={`Search ${label.toLowerCase()}`}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
              />
            </div>
          )}
          <div
            ref={list}
            id={`${id}-list`}
            role="listbox"
            aria-label={label}
            tabIndex={-1}
            {...(searchable ? {} : keyboard)}
            className="max-h-72 overflow-y-auto p-1.5 [scrollbar-color:var(--color-ink-200)_transparent] [scrollbar-width:thin] focus:outline-none"
          >
            {rows.map((o, i) => (
              <div
                key={o.value}
                id={`${id}-${i}`}
                role="option"
                tabIndex={-1}
                aria-selected={o.value === value}
                onClick={() => pick(o.value)}
                onKeyDown={onKeyDown}
                onMouseMove={() => setActive(i)}
                className={cx(
                  'flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm',
                  i === active && 'bg-ink-100/70',
                  o.value === value ? 'font-medium text-ink-950' : 'text-ink-700',
                )}
              >
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.count !== undefined && <span className="text-xs text-ink-400 tabular-nums">{o.count}</span>}
                <Check className={cx('size-4 shrink-0 text-gold-600', o.value !== value && 'invisible')} />
              </div>
            ))}
          </div>
          {!rows.length && <p className="px-4 pt-1 pb-4 text-center text-sm text-ink-500">Nothing found</p>}
        </div>
      )}
    </div>
  );
}
