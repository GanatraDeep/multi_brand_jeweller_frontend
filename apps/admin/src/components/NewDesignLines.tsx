import { type Category, formatInr, type NewProductLine, type Storefront } from '@jeweller/api';
import { Gem, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { cx, Field, Toggle } from './ui';

/** A design bought for the first time, drafted on the purchase form. */
export interface DesignDraft {
  key: number;
  name: string;
  categoryId: string;
  cost: string;
  /** Selling price put on every brand; leave empty to price later. */
  price: string;
  /** null = the category's setting. */
  stockByVariant: boolean | null;
  selected: Record<string, string[]>;
  /** Quantity per variation (keyed by its JSON), or under "" for a single SKU. */
  qty: Record<string, string>;
  /** Variations read from Excel: exactly these rows, instead of every combination of `selected`. */
  fixed?: Record<string, string>[];
}

let seq = 0;
export const emptyDesign = (categoryId = ''): DesignDraft => ({
  key: ++seq,
  name: '',
  categoryId,
  cost: '',
  price: '',
  stockByVariant: null,
  selected: {},
  qty: {},
});

const combos = (selected: Record<string, string[]>): Record<string, string>[] => {
  const entries = Object.entries(selected).filter(([, v]) => v.length);
  if (!entries.length) return [];
  return entries.reduce<Record<string, string>[]>(
    (acc, [name, values]) => acc.flatMap((c) => values.map((v) => ({ ...c, [name]: v }))),
    [{}],
  );
};

const variantsOf = (d: DesignDraft) => d.fixed ?? combos(d.selected);
const byVariantOf = (d: DesignDraft, categories: Category[]) =>
  d.stockByVariant ?? categories.find((c) => c.id === d.categoryId)?.stockByVariant ?? true;
/** Variations that get their own stock count; one entry ("") for a single SKU. */
const stockRows = (d: DesignDraft, categories: Category[]) => {
  const variants = variantsOf(d);
  return variants.length && byVariantOf(d, categories) ? variants : [];
};
const pieces = (d: DesignDraft, categories: Category[]) => {
  const rows = stockRows(d, categories);
  return rows.length ? rows.reduce((s, v) => s + Number(d.qty[JSON.stringify(v)] || 0), 0) : Number(d.qty[''] || 0);
};

export const designsTotal = (designs: DesignDraft[], categories: Category[]) =>
  designs.reduce((s, d) => s + pieces(d, categories) * Number(d.cost || 0), 0);

/** Turns the drafts into purchase lines; the product is created when the purchase is saved. */
export function toNewProductLines(
  designs: DesignDraft[],
  categories: Category[],
  storefronts: Storefront[],
): NewProductLine[] {
  return designs.map((d) => {
    const variants = variantsOf(d);
    const rows = stockRows(d, categories);
    return {
      newProduct: {
        name: d.name.trim(),
        categoryId: d.categoryId,
        variants,
        stockByVariant: byVariantOf(d, categories),
        listings: d.price
          ? storefronts.map((s) => ({ storefrontId: s.id, price: Number(d.price), discountPercent: 0 }))
          : [],
      },
      unitCost: Number(d.cost || 0),
      quantities: rows.length ? rows.map((v) => Number(d.qty[JSON.stringify(v)] || 0)) : [Number(d.qty[''] || 0)],
    };
  });
}

export function NewDesignLines({
  designs,
  onChange,
  categories,
}: {
  designs: DesignDraft[];
  onChange: (d: DesignDraft[]) => void;
  categories: Category[];
}) {
  const update = (key: number, patch: Partial<DesignDraft>) =>
    onChange(designs.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  return (
    <div className="space-y-3">
      {designs.map((d) => (
        <DesignCard
          key={d.key}
          design={d}
          categories={categories}
          onChange={(patch) => update(d.key, patch)}
          onRemove={() => onChange(designs.filter((x) => x.key !== d.key))}
        />
      ))}
      <button
        type="button"
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-gold-300 bg-gold-50/40 px-4 py-3 text-sm font-medium text-gold-800 transition hover:bg-gold-50"
        onClick={() => onChange([...designs, emptyDesign(categories[0]?.id)])}
      >
        <Plus className="size-4" /> New design (not in the catalogue yet)
      </button>
    </div>
  );
}

function DesignCard({
  design: d,
  categories,
  onChange,
  onRemove,
}: {
  design: DesignDraft;
  categories: Category[];
  onChange: (patch: Partial<DesignDraft>) => void;
  onRemove: () => void;
}) {
  const category = categories.find((c) => c.id === d.categoryId);
  const [custom, setCustom] = useState<Record<string, string>>({});
  const byVariant = byVariantOf(d, categories);
  const rows = stockRows(d, categories);
  const total = pieces(d, categories);
  const variants = variantsOf(d);
  const toggle = (attr: string, value: string) => {
    const cur = d.selected[attr] ?? [];
    onChange({
      selected: { ...d.selected, [attr]: cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value] },
    });
  };
  const setQty = (k: string, v: string) => onChange({ qty: { ...d.qty, [k]: v } });

  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-gold-200">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-lg bg-gold-50 text-gold-700">
          <Gem className="size-4" />
        </span>
        <p className="flex-1 text-sm font-medium">New design</p>
        <span className="text-xs text-ink-500">
          {total} pcs · {formatInr(total * Number(d.cost || 0))}
        </span>
        <button
          type="button"
          className="btn-ghost size-8 p-0"
          aria-label={`Remove ${d.name || 'new design'}`}
          onClick={onRemove}
        >
          <Trash2 className="size-4" />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Name" className="sm:col-span-2">
          <input
            className="input"
            required
            placeholder="e.g. Lotus Pearl Ring"
            value={d.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        </Field>
        <Field label="Category">
          <select
            className="input"
            required
            value={d.categoryId}
            onChange={(e) =>
              onChange({ categoryId: e.target.value, selected: {}, qty: {}, fixed: undefined, stockByVariant: null })
            }
          >
            <option value="">Select…</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.skuPrefix})
              </option>
            ))}
          </select>
        </Field>
        <Field label="Cost / pc (₹)">
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            required
            value={d.cost}
            onChange={(e) => onChange({ cost: e.target.value })}
          />
        </Field>
      </div>

      {category && category.attributes.length > 0 && !d.fixed && (
        <div className="mt-3 space-y-2">
          {category.attributes.map((a) => {
            const values = [...new Set([...a.values, ...(d.selected[a.name] ?? [])])];
            return (
              <div key={a.id} className="flex flex-wrap items-center gap-1.5">
                <span className="w-20 text-xs font-medium text-ink-500">{a.name}</span>
                {values.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => toggle(a.name, v)}
                    className={cx(
                      'rounded-full px-2.5 py-1 text-xs ring-1 transition',
                      d.selected[a.name]?.includes(v)
                        ? 'bg-ink-900 text-white ring-ink-900'
                        : 'bg-white text-ink-700 ring-ink-200 hover:ring-ink-400',
                    )}
                  >
                    {v}
                  </button>
                ))}
                <input
                  className="input h-8 w-32 text-xs"
                  placeholder={`Add ${a.name.toLowerCase()}…`}
                  value={custom[a.name] ?? ''}
                  onChange={(e) => setCustom((c) => ({ ...c, [a.name]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return;
                    e.preventDefault();
                    const v = (custom[a.name] ?? '').trim();
                    if (v && !(d.selected[a.name] ?? []).includes(v)) toggle(a.name, v);
                    setCustom((c) => ({ ...c, [a.name]: '' }));
                  }}
                />
              </div>
            );
          })}
        </div>
      )}

      {variants.length > 0 && (
        <div className="mt-3">
          <Toggle
            checked={byVariant}
            onChange={(v) => onChange({ stockByVariant: v })}
            label="Keep stock for each variation"
            hint={byVariant ? 'Enter pieces received for each one.' : 'One stock count; the variations become options.'}
          />
        </div>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_12rem]">
        {rows.length ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {rows.map((v) => {
              const k = JSON.stringify(v);
              return (
                <label key={k} className="flex items-center gap-2 rounded-xl bg-ivory px-2.5 py-1.5 text-xs">
                  <span className="min-w-0 flex-1 truncate">{Object.values(v).join(' / ')}</span>
                  <input
                    className="input h-8 w-16 px-2 text-right text-xs"
                    type="number"
                    min="0"
                    aria-label={`Pieces of ${Object.values(v).join(' / ')}`}
                    value={d.qty[k] ?? ''}
                    onChange={(e) => setQty(k, e.target.value)}
                  />
                </label>
              );
            })}
          </div>
        ) : (
          <Field label={variants.length ? 'Pieces received (all options)' : 'Pieces received'}>
            <input
              className="input"
              type="number"
              min="1"
              required
              value={d.qty[''] ?? ''}
              onChange={(e) => setQty('', e.target.value)}
            />
          </Field>
        )}
        <Field label="Selling price, all brands (₹)" hint="Optional; set brand prices later">
          <input
            className="input"
            type="number"
            min="0"
            step="0.01"
            value={d.price}
            onChange={(e) => onChange({ price: e.target.value })}
          />
        </Field>
      </div>
      <p className="mt-2 text-xs text-ink-500">
        Saved as a new product
        {category ? ` with the next ${category.skuPrefix} SKU` : ''}
        {rows.length > 1 ? ` and ${rows.length} variant SKUs` : ''}.
      </p>
    </div>
  );
}
