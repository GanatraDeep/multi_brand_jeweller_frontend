import { formatInr, type ListingInput } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ImagePlus, Sparkles, X } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { BrandDot, Card, cx, ErrorText, Field, PageHeader, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { titleCase } from '../lib/format';
import { useSession } from '../lib/session';

interface ListingDraft {
  enabled: boolean;
  price: string;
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
  const [costPrice, setCostPrice] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [imageInput, setImageInput] = useState('');
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [listings, setListings] = useState<Record<string, ListingDraft>>({});

  const category = categories.data?.find((c) => c.id === categoryId);
  const nextSku = category
    ? `${category.skuPrefix}${String(category.nextSkuNumber).padStart(category.skuPadding, '0')}`
    : null;
  const variants = useMemo(() => combinations(selected), [selected]);

  const listing = (id: string): ListingDraft =>
    listings[id] ?? { enabled: true, price: '', discountPercent: '0', moq: '' };
  const updateListing = (id: string, patch: Partial<ListingDraft>) =>
    setListings((prev) => ({ ...prev, [id]: { ...listing(id), ...patch } }));

  const toggleValue = (attr: string, value: string) =>
    setSelected((prev) => {
      const cur = prev[attr] ?? [];
      return { ...prev, [attr]: cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value] };
    });

  const addImage = () => {
    const urls = imageInput
      .split(/\s+/)
      .map((u) => u.trim())
      .filter((u) => /^https?:\/\//.test(u));
    if (urls.length) setImages((prev) => [...prev, ...urls.filter((u) => !prev.includes(u))]);
    setImageInput('');
  };

  const create = useMutation({
    mutationFn: () => {
      const listingInputs: ListingInput[] = storefronts
        .map((sf) => ({ sf, l: listing(sf.id) }))
        .filter(({ l }) => l.enabled && l.price)
        .map(({ sf, l }) => ({
          storefrontId: sf.id,
          price: Number(l.price),
          discountPercent: Number(l.discountPercent || 0),
          moq: l.moq ? Number(l.moq) : null,
        }));
      return api.products.create({
        name,
        description: description || undefined,
        categoryId,
        costPrice: Number(costPrice || 0),
        images: images.map((url) => ({ url })),
        variants,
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
    const first = storefronts.map((s) => listing(s.id)).find((l) => l.price);
    if (!first) return;
    for (const sf of storefronts) updateListing(sf.id, { price: first.price });
  };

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
              <Field label="Purchase cost per piece (₹)">
                <input
                  className="input"
                  type="number"
                  min="0"
                  step="0.01"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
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

          <Card
            title="Images"
            action={
              <span className="text-xs text-ink-400">Paste image links; direct upload comes with cloud storage</span>
            }
          >
            <div className="flex gap-2">
              <input
                className="input"
                placeholder="https://…/ring-front.jpg"
                value={imageInput}
                onChange={(e) => setImageInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addImage();
                  }
                }}
              />
              <button type="button" className="btn-secondary" onClick={addImage}>
                <ImagePlus className="size-4" /> Add
              </button>
            </div>
            {images.length > 0 && (
              <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
                {images.map((url, i) => (
                  <div key={url} className="group relative aspect-square overflow-hidden rounded-xl bg-ink-100">
                    <img src={url} alt="" className="size-full object-cover" />
                    {i === 0 && (
                      <span className="absolute bottom-1 left-1 rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-medium">
                        Cover
                      </span>
                    )}
                    <button
                      type="button"
                      className="absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-white/90 opacity-0 transition group-hover:opacity-100"
                      onClick={() => setImages((prev) => prev.filter((u) => u !== url))}
                      aria-label="Remove image"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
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
                    {variants.length} variants: {nextSku}-01 to {nextSku}-{String(variants.length).padStart(2, '0')}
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
              {storefronts.map((sf) => {
                const l = listing(sf.id);
                const final = l.price ? Number(l.price) * (1 - Number(l.discountPercent || 0) / 100) : 0;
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
                        <span className="text-[11px] text-ink-400">Price (₹)</span>
                        <span className="text-[11px] text-ink-400">Discount (%)</span>
                        <span className="text-[11px] text-ink-400">Min. order (pcs)</span>
                        <input
                          className="input"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="Price ₹"
                          aria-label="Price"
                          value={l.price}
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
                <dd>{variants.length || 1}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-500">Listed on</dt>
                <dd>{storefronts.filter((s) => listing(s.id).enabled && listing(s.id).price).length} brands</dd>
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
