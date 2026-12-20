import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { SingleImageField } from '../ImageUploader';
import { cx, Field, Segmented, Toggle } from '../ui';

/** Small form controls shared by the Storefront studio editors. */

export function Text({
  label,
  value,
  onChange,
  hint,
  placeholder,
  max = 200,
  className,
  list,
}: {
  label: string;
  value?: string;
  onChange: (v: string | undefined) => void;
  hint?: ReactNode;
  placeholder?: string;
  max?: number;
  className?: string;
  /** id of a <datalist> with suggestions, e.g. site links. */
  list?: string;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <input
        className="input"
        value={value ?? ''}
        maxLength={max}
        placeholder={placeholder}
        list={list}
        onChange={(e) => onChange(e.target.value || undefined)}
      />
    </Field>
  );
}

export function Area({
  label,
  value,
  onChange,
  hint,
  rows = 4,
  max = 2000,
  className,
}: {
  label: string;
  value?: string;
  onChange: (v: string | undefined) => void;
  hint?: ReactNode;
  rows?: number;
  max?: number;
  className?: string;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <textarea
        className="input min-h-0 py-2"
        rows={rows}
        maxLength={max}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || undefined)}
      />
    </Field>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  hint,
}: {
  label: string;
  value?: number;
  onChange: (v: number | undefined) => void;
  min?: number;
  max?: number;
  hint?: ReactNode;
}) {
  return (
    <Field label={label} hint={hint}>
      <input
        className="input"
        type="number"
        min={min}
        max={max}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
      />
    </Field>
  );
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div>
      <p className="label mb-1.5">{label}</p>
      <Segmented value={value} options={options} onChange={onChange} />
    </div>
  );
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value?: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={label}
          value={value ?? '#000000'}
          onChange={(e) => onChange(e.target.value)}
          className="size-10 shrink-0 cursor-pointer rounded-lg border border-ink-200 bg-white p-1"
        />
        <input
          className="input font-mono uppercase"
          value={value ?? ''}
          maxLength={7}
          onChange={(e) => /^#[0-9a-fA-F]{0,6}$/.test(e.target.value) && onChange(e.target.value)}
        />
      </div>
    </Field>
  );
}

export function ImageField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value?: string;
  onChange: (v: string | undefined) => void;
  hint?: ReactNode;
}) {
  return (
    <div>
      <p className="label mb-1.5">{label}</p>
      <SingleImageField value={value ?? null} onChange={(url) => onChange(url ?? undefined)} />
      {hint && <p className="mt-1 text-xs text-ink-400">{hint}</p>}
    </div>
  );
}

export function Switch({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string;
  checked?: boolean;
  onChange: (v: boolean) => void;
  hint?: ReactNode;
}) {
  return <Toggle label={label} checked={!!checked} onChange={onChange} hint={hint} />;
}

/** An editable list with add, remove and reorder. */
export function ListEditor<T>({
  items,
  onChange,
  make,
  render,
  addLabel,
  max = 50,
  title,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  make: () => T;
  render: (item: T, set: (next: T) => void, index: number) => ReactNode;
  addLabel: string;
  max?: number;
  title?: (item: T, index: number) => ReactNode;
}) {
  const move = (i: number, d: number) => {
    const next = [...items];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x!);
    onChange(next);
  };
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: list rows have no id
        <div key={i} className="rounded-xl border border-ink-200/80 bg-ink-50/40 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-ink-500">{title ? title(item, i) : `#${i + 1}`}</span>
            <div className="flex shrink-0 gap-1">
              <IconBtn label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                <ArrowUp className="size-3.5" />
              </IconBtn>
              <IconBtn label="Move down" disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                <ArrowDown className="size-3.5" />
              </IconBtn>
              <IconBtn label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))} danger>
                <Trash2 className="size-3.5" />
              </IconBtn>
            </div>
          </div>
          {render(item, (next) => onChange(items.map((x, j) => (j === i ? next : x))), i)}
        </div>
      ))}
      {items.length < max && (
        <button type="button" className="btn-secondary h-9 text-xs" onClick={() => onChange([...items, make()])}>
          <Plus className="size-3.5" /> {addLabel}
        </button>
      )}
    </div>
  );
}

export function IconBtn({
  label,
  onClick,
  children,
  disabled,
  danger,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'grid size-7 place-items-center rounded-lg border border-ink-200 bg-white text-ink-500 transition hover:text-ink-900 disabled:opacity-30',
        danger && 'hover:border-rose-200 hover:text-rose-700',
      )}
    >
      {children}
    </button>
  );
}

/** Two-column grid for fields. */
export function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}
