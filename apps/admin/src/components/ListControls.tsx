import type { ListView } from '@jeweller/api';
import { ChevronLeft, ChevronRight, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { cx } from './ui';

export interface ColumnDef {
  key: string;
  label: string;
}

const SIZES: { value: NonNullable<ListView['imageSize']>; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'sm', label: 'S' },
  { value: 'md', label: 'M' },
  { value: 'lg', label: 'L' },
];

/** "View" menu: layout, image size, columns and rows per page, saved per person. */
export function ViewMenu({
  view,
  onChange,
  onReset,
  columns,
  layouts = true,
  pageSizes = [12, 24, 48, 96],
}: {
  view: Required<ListView>;
  onChange: (patch: Partial<ListView>) => void;
  onReset: () => void;
  columns?: ColumnDef[];
  layouts?: boolean;
  pageSizes?: number[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const toggleColumn = (key: string) =>
    onChange({ columns: view.columns.includes(key) ? view.columns.filter((c) => c !== key) : [...view.columns, key] });

  return (
    <div ref={ref} className="relative">
      <button type="button" className="btn-secondary h-10" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <SlidersHorizontal className="size-4" /> View
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-72 space-y-4 rounded-2xl border border-ink-200 bg-white p-4 shadow-pop">
          {layouts && (
            <Section title="Layout">
              <Pills
                value={view.layout}
                options={[
                  { value: 'grid', label: 'Cards' },
                  { value: 'list', label: 'Table' },
                ]}
                onChange={(layout) => onChange({ layout })}
              />
            </Section>
          )}
          <Section title="Image size">
            <Pills value={view.imageSize} options={SIZES} onChange={(imageSize) => onChange({ imageSize })} />
          </Section>
          {columns && view.layout === 'list' && (
            <Section title="Columns">
              <div className="grid grid-cols-2 gap-1">
                {columns.map((c) => (
                  <label
                    key={c.key}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-ivory"
                  >
                    <input
                      type="checkbox"
                      className="accent-gold-500"
                      checked={view.columns.includes(c.key)}
                      onChange={() => toggleColumn(c.key)}
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            </Section>
          )}
          <Section title="Per page">
            <Pills
              value={view.pageSize}
              options={pageSizes.map((n) => ({ value: n, label: String(n) }))}
              onChange={(pageSize) => onChange({ pageSize })}
            />
          </Section>
          <button type="button" className="btn-ghost h-8 w-full justify-center text-xs" onClick={onReset}>
            <RotateCcw className="size-3.5" /> Reset to default
          </button>
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-semibold tracking-wider text-ink-400 uppercase">{title}</p>
      {children}
    </div>
  );
}

function Pills<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-xl bg-ink-100/70 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 rounded-lg px-2 py-1 text-xs font-medium transition',
            value === o.value ? 'bg-white text-ink-950 shadow-sm' : 'text-ink-500 hover:text-ink-900',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Page numbers with previous/next; hidden when everything fits on one page. */
export function Pager({
  page,
  pages,
  total,
  onPage,
}: {
  page: number;
  pages: number;
  total: number;
  onPage: (p: number) => void;
}) {
  if (pages <= 1) return null;
  const nums = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter((n) => n >= 1 && n <= pages)
    .sort((a, b) => a - b);
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-ink-500">
        Page {page} of {pages} · {total} items
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="btn-ghost size-9 px-0"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="size-4" />
        </button>
        {nums.map((n, i) => (
          <span key={n} className="flex items-center">
            {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-ink-400">…</span>}
            <button
              type="button"
              onClick={() => onPage(n)}
              className={cx(
                'size-9 rounded-xl text-sm font-medium transition',
                n === page ? 'bg-ink-950 text-white' : 'text-ink-600 hover:bg-white',
              )}
            >
              {n}
            </button>
          </span>
        ))}
        <button
          type="button"
          className="btn-ghost size-9 px-0"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}

/** Sticky bar for actions on selected rows. */
export function SelectionBar({
  count,
  onClear,
  children,
}: {
  count: number;
  onClear: () => void;
  children: ReactNode;
}) {
  if (!count) return null;
  return (
    <div className="sticky bottom-4 z-30 mx-auto mt-4 flex w-fit max-w-full flex-wrap items-center gap-2 rounded-2xl bg-ink-950 px-3 py-2 text-white shadow-pop">
      <span className="px-2 text-sm font-medium">{count} selected</span>
      {children}
      <button
        type="button"
        className="rounded-xl px-3 py-1.5 text-sm text-ink-300 hover:bg-white/10 hover:text-white"
        onClick={onClear}
      >
        Clear
      </button>
    </div>
  );
}

export function BarButton({
  onClick,
  children,
  danger,
  disabled,
}: {
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition disabled:opacity-50',
        danger ? 'text-red-300 hover:bg-red-500/20 hover:text-red-200' : 'text-ink-100 hover:bg-white/10',
      )}
    >
      {children}
    </button>
  );
}

/** Image box sizes for each setting, in cards and table rows. */
export const IMAGE_CLASS = {
  table: { none: '', sm: 'size-9', md: 'size-12', lg: 'size-20' },
} as const;
