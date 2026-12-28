import { formatInr, type ListingInput } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { ImageGalleryEditor } from '../components/ImageUploader';
import { type FormEvent, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { BrandDot, Card, cx, ErrorText, Field, PageHeader, Spinner, Toggle } from '../components/ui';
import { PurchaseOnlyNotice } from '../components/PurchaseOnlyNotice';
import { api } from '../lib/api';
import { resolvePrices, useCatalogueSettings } from '../lib/catalogue';
import { titleCase } from '../lib/format';
import { useSession } from '../lib/session';

interface ListingDraft {
  enabled: boolean;
  /** Undefined until typed: the price then follows the price rules. */
  price?: string;
  discountPercent: string;
  moq: string;
}

/** Every combination of the chosen values, e.g. Size 6/7 × Gold/Silver → 4 variants. */
function combinations(selected: Record<string, string[]>): Record<string, string>[] {
  const entries = Object.entries(selected).filter(([, v]) => v.length);
  if (!entries.length) return [];
  return entries.reduce<Record<string, string>[]>(
    (acc, [name, values]) => acc.flatMap((combo) => values.map((v) => ({ ...combo, [name]: v }))),
    [{}],
  );
}

export function NewProductPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { storefronts } = useSession();
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.categories.list });

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  /** Undefined until typed: the cost then follows the price rule. */
  const [costTyped, setCostTyped] = useState<string>();
  const [weight, setWeight] = useState('');
  const { pricing, directProductAdd } = useCatalogueSettings();
  const [images, setImages] = useState<string[]>([]);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [listings, setListings] = useState<Record<string, ListingDraft>>({});
  const [trackStock, setTrackStock] = useState(true);
  const [opening, setOpening] = useState<Record<string, string>>({});
  const [stockByVariantOverride, setStockByVariantOverride] = useState<boolean | null>(null);

  const category = categories.data?.find((c) => c.id === categoryId);
  const nextSku = category
    ? `${category.skuPrefix}${String(category.nextSkuNumber).padStart(category.skuPadding, '0')}`
    : null;
  const variants = useMemo(() => combinations(selected), [selected]);
  const stockByVariant = stockByVariantOverride ?? category?.stockByVariant ?? true;
  const skuCount = stockByVariant ? variants.length || 1 : 1;

  const listing = (id: string): ListingDraft => listings[id] ?? { enabled: true, discountPercent: '0', moq: '' };
  const updateListing = (id: string, patch: Partial<ListingDraft>) =>
    setListings((prev) => ({ ...prev, [id]: { ...listing(id), ...patch } }));

  const resolved = resolvePrices(
    {
      price: (pricing.baseStorefrontId && listing(pricing.baseStorefrontId).price) || '',
      cost: costTyped,
      brandPrices: Object.fromEntries(
        Object.entries(listings).flatMap(([id, l]) => (l.price === undefined ? [] : [[id, l.price]])),
      ),
    },
    pricing,
    categoryId || undefined,
    storefronts,
  );
  const autoPrice = new Map(resolved.brands.filter((b) => b.auto).map((b) => [b.storefront.id, b.value]));
  /** What the price box of a brand shows. */
  const priceOf = (id: string) => listing(id).price ?? autoPrice.get(id) ?? '';
  // The brand the others are calculated from comes first.
  const ordered = [...storefronts].sort(
    (a, b) => Number(b.id === pricing.baseStorefrontId) - Number(a.id === pricing.baseStorefrontId),
  );

  const toggleValue = (attr: string, value: string) =>
    setSelected((prev) => {
      const cur = prev[attr] ?? [];
      return { ...prev, [attr]: cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value] };
    });

  const create = useMutation({
    mutationFn: () => {
      const listingInputs: ListingInput[] = storefronts
        .map((sf) => ({ sf, l: listing(sf.id) }))
        .filter(({ sf, l }) => l.enabled && priceOf(sf.id))
        .map(({ sf, l }) => ({
          storefrontId: sf.id,
          price: Number(priceOf(sf.id)),
          discountPercent: Number(l.discountPercent || 0),
          moq: l.moq ? Number(l.moq) : null,
        }));
      return api.products.create({
        name,
        description: description || undefined,
        categoryId,
        costPrice: Number(resolved.cost || 0),
        weightGrams: weight ? Number(weight) : undefined,
        images: images.map((url) => ({ url })),
        variants,
        stockByVariant,
        trackStock,
        openingStock: !trackStock
          ? undefined
          : stockByVariant && variants.length
            ? variants.map((v) => Number(opening[JSON.stringify(v)] || 0))
            : [Number(opening[''] || 0)],
        listings: listingInputs,
      });
    },
    onSuccess: (p) => {
      void qc.invalidateQueries({ queryKey: ['products'] });
      void qc.invalidateQueries({ queryKey: ['categories'] });
      toast.success(`${p.name} created as ${p.sku}`);
      navigate(`/products/${p.id}`);
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  const copyFirstPrice = () => {
    const first = ordered.map((s) => priceOf(s.id)).find(Boolean);
    if (!first) return;
    for (const sf of storefronts) updateListing(sf.id, { price: first });
  };

  if (!directProductAdd) return <PurchaseOnlyNotice />;
  return (
    <>
      <Link to="/products" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900">
        <ArrowLeft className="size-4" /> Products
      </Link>
      <PageHeader title="New product" subtitle="One design, shared stock, priced separately for each brand." />
      <form onSubmit={submit} className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          <Card title="Basics">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" className="sm:col-span-2">
                <input
                  className="input"
                  required
                  placeholder="e.g. Kundan Floral Ring"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
              <Field label="Category">
                <select
                  className="input"
                  required
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setSelected({});
                    setStockByVariantOverride(null);
                  }}
                >
                  <option value="">Select…</option>
                  {categories.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.skuPrefix})
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Purchase cost per piece (₹)"
                hint={resolved.costAuto ? 'From your price rule; type to change it' : undefined}
              >
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={resolved.cost}
                  onChange={(e) => setCostTyped(e.target.value)}
                  onBlur={() => costTyped === '' && setCostTyped(undefined)}
                />
              </Field>
              <Field label="Weight per piece (g)">
                <input
                  className="input"
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                />
              </Field>
              <Field label="Description" className="sm:col-span-2">
                <textarea
                  className="input"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </Field>
            </div>
          </Card>

          <Card title="Images" action={<span className="text-xs text-ink-400">The first image is the cover</span>}>
            <ImageGalleryEditor images={images} onChange={setImages} />
          </Card>

          {category && category.attributes.length > 0 && (
            <Card
              title="Variations"
              action={
                <span className="text-xs text-ink-400">
                  Pick values to create variants; leave empty for a single item
                </span>
              }
            >
              <div className="space-y-4">
                {category.attributes.map((a) => {
                  const values = a.values.length ? a.values : (selected[a.name] ?? []);
                  return (
                    <div key={a.id}>
                      <p className="label">{a.name}</p>
                      <div className="flex flex-wrap gap-2">
                        {values.map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => toggleValue(a.name, v)}
                            className={cx(
                              'rounded-full px-3 py-1.5 text-sm ring-1 transition',
                              selected[a.name]?.includes(v)
                                ? 'bg-ink-900 text-white ring-ink-900'
                                : 'bg-white text-ink-700 ring-ink-200 hover:ring-ink-400',
                            )}
                          >
                            {v}
                          </button>
                        ))}
                        <input
                          className="input h-9 w-40"
                          placeholder={`Add ${a.name.toLowerCase()}…`}
                          value={custom[a.name] ?? ''}
                          onChange={(e) => setCustom((c) => ({ ...c, [a.name]: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const v = (custom[a.name] ?? '').trim();
                              if (v && !(selected[a.name] ?? []).includes(v)) toggleValue(a.name, v);
                              setCustom((c) => ({ ...c, [a.name]: '' }));
                            }
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              {variants.length > 0 && (
                <div className="mt-5 rounded-xl bg-ivory p-3">
                  <p className="mb-2 text-xs font-medium text-ink-500">
                    {stockByVariant
                      ? `${variants.length} variants, each with its own stock: ${nextSku}-01 to ${nextSku}-${String(variants.length).padStart(2, '0')}`
                      : `One SKU (${nextSku}) with one stock count. Customers pick from these options:`}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {variants.map((v) => (
                      <span
                        key={JSON.stringify(v)}
                        className="rounded-md bg-white px-2 py-1 text-xs ring-1 ring-ink-200"
                      >
                        {Object.values(v).join(' / ')}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          )}

          <Card title="Stock">
            <div className="space-y-3">
              <Toggle
                checked={trackStock}
                onChange={setTrackStock}
                label="Track stock for this product"
                hint="Turn off for made-to-order or unlimited items. They always show as available."
              />
              {category && category.attributes.length > 0 && (
                <Toggle
                  checked={stockByVariant}
                  disabled={!trackStock}
                  onChange={(v) => setStockByVariantOverride(v)}
                  label="Keep stock for each variation"
                  hint={
                    stockByVariant
                      ? 'Each size or colour combination gets its own SKU and stock count.'
                      : 'One SKU and one stock count. Variations are just options the customer picks.'
                  }
                  note={
                    stockByVariantOverride !== null && stockByVariantOverride !== category.stockByVariant
                      ? `Category default is ${category.stockByVariant ? 'on' : 'off'}`
                      : undefined
                  }
                />
              )}
              {trackStock && (
                <div className="rounded-xl bg-ivory p-3">
                  <p className="text-sm font-medium text-ink-900">Opening stock</p>
                  <p className="mb-2 text-xs text-ink-500">
                    Pieces you already have. For stock you're buying now, record a purchase instead; it can add new
                    designs too.
                  </p>
                  {stockByVariant && variants.length > 0 ? (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {variants.map((v) => {
                        const k = JSON.stringify(v);
                        const label = Object.values(v).join(' / ');
                        return (
                          <label key={k} className="flex items-center gap-2 rounded-lg bg-white px-2 py-1.5 text-xs">
                            <span className="min-w-0 flex-1 truncate">{label}</span>
                            <input
                              className="input h-8 w-16 px-2 text-right text-xs"
                              type="number"
                              min="0"
                              aria-label={`Opening stock of ${label}`}
                              value={opening[k] ?? ''}
                              onChange={(e) => setOpening((o) => ({ ...o, [k]: e.target.value }))}
                            />
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <input
                      className="input w-40"
                      type="number"
                      min="0"
                      placeholder="0"
                      aria-label="Opening stock"
                      value={opening[''] ?? ''}
                      onChange={(e) => setOpening((o) => ({ ...o, '': e.target.value }))}
                    />
                  )}
                </div>
              )}
            </div>
          </Card>

          <Card
            title="Brand pricing"
            action={
              <button
                type="button"
                className="text-sm font-medium text-gold-600 hover:text-gold-700"
                onClick={copyFirstPrice}
              >
                Copy first price to all
              </button>
            }
          >
            <div className="space-y-3">
              {ordered.map((sf) => {
                const l = listing(sf.id);
                const price = priceOf(sf.id);
                const auto = l.price === undefined && autoPrice.has(sf.id);
                const final = price ? Number(price) * (1 - Number(l.discountPercent || 0) / 100) : 0;
                return (
                  <div
                    key={sf.id}
                    className={cx(
                      'rounded-xl border p-4 transition',
                      l.enabled ? 'border-ink-200 bg-white' : 'border-dashed border-ink-200 bg-ivory',
                    )}
                  >
                    <label className="mb-3 flex cursor-pointer items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-medium">
                        <BrandDot color={sf.theme.colors?.primary} />
                        {sf.name}
                        <span className="text-xs font-normal text-ink-400">{titleCase(sf.businessModel)}</span>
                      </span>
                      <span className="flex items-center gap-2 text-sm text-ink-500">
                        {l.enabled && final > 0 && <span>Sells at {formatInr(final)}</span>}
                        <input
                          type="checkbox"
                          className="size-4 accent-gold-500"
                          checked={l.enabled}
                          onChange={(e) => updateListing(sf.id, { enabled: e.target.checked })}
                        />
                      </span>
                    </label>
                    {l.enabled && (
                      <div className="grid grid-cols-3 gap-2">
                        <span className="text-[11px] text-ink-400">
                          Price (₹) {auto && <span className="font-medium text-gold-700">Auto</span>}
                        </span>
                        <span className="text-[11px] text-ink-400">Discount (%)</span>
                        <span className="text-[11px] text-ink-400">Min. order (pcs)</span>
                        <input
                          className="input"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Price ₹"
                          aria-label="Price"
                          value={price}
                          onChange={(e) => updateListing(sf.id, { price: e.target.value })}
                        />
                        <input
                          className="input"
                          type="number"
                          min="0"
                          max="100"
                          placeholder="Discount %"
                          aria-label="Discount %"
                          value={l.discountPercent}
                          onChange={(e) => updateListing(sf.id, { discountPercent: e.target.value })}
                        />
                        <input
                          className="input"
                          type="number"
                          min="1"
                          placeholder={`MOQ ${sf.defaultMoq}`}
                          aria-label="MOQ"
                          value={l.moq}
                          onChange={(e) => updateListing(sf.id, { moq: e.target.value })}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start">
          <Card>
            <div className="flex items-center gap-2 text-gold-600">
              <Sparkles className="size-4" />
              <span className="text-xs font-medium tracking-wide uppercase">Summary</span>
            </div>
            <div className="mt-4 aspect-square overflow-hidden rounded-xl bg-gradient-to-br from-gold-50 to-ink-100">
              {images[0] && <img src={images[0]} alt="" className="size-full object-cover" />}
            </div>
            <p className="mt-4 font-display text-xl">{name || 'Untitled design'}</p>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-500">SKU</dt>
                <dd className="font-mono">{nextSku ?? '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Variants</dt>
                <dd>{skuCount}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Stock</dt>
                <dd>{!trackStock ? 'Not tracked' : stockByVariant ? 'Per variation' : 'One count'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Listed on</dt>
                <dd>{storefronts.filter((s) => listing(s.id).enabled && priceOf(s.id)).length} brands</dd>
              </div>
            </dl>
            <button type="submit" className="btn-gold mt-5 h-11 w-full" disabled={create.isPending}>
              {create.isPending ? <Spinner /> : 'Create product'}
            </button>
            <ErrorText error={create.error} />
          </Card>
        </div>
      </form>
    </>
  );
}
