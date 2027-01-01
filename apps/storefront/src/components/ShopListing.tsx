import type { StoreSortKey } from '@jeweller/api';
import Link from 'next/link';
import { PrivateGate } from '@/components/private/PrivateGate';
import { ProductCard } from '@/components/ProductCard';
import { getStoreApi, getStoreConfig, isB2B, isLocked } from '@/lib/store';

const SORT_LABELS: Record<StoreSortKey, string> = {
  newest: 'New arrivals',
  price_asc: 'Price: low to high',
  price_desc: 'Price: high to low',
  name_asc: 'Name: A to Z',
};

export type ShopParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

/** The product list with the filters and sorting chosen in the Storefront studio. */
export async function ShopListing({ category, params }: { category?: string; params: ShopParams }) {
  const config = await getStoreConfig();
  if (!config) return null;
  if (isLocked(config)) return <PrivateGate config={config} next="/shop" />;
  const f = config.theme.filters;
  const api = await getStoreApi();
  const categories = await api.store.categories();
  const active = categories.find((c) => c.slug === category);

  const sort = (f.sorts.find((s) => s === one(params.sort)) ?? f.defaultSort) as StoreSortKey;
  const page = Math.max(1, Number(one(params.page)) || 1);
  const q = one(params.q)?.trim();
  const priceIdx = one(params.price);
  const range = priceIdx !== undefined ? f.priceRanges[Number(priceIdx)] : undefined;
  const inStock = one(params.stock) === '1';

  // Attribute filters: values offered by the categories in view.
  const pool = active ? [active] : categories;
  const attributes = f.attributes
    .map((name) => ({
      name,
      values: [
        ...new Set(
          pool.flatMap((c) => c.attributes.find((a) => a.name.toLowerCase() === name.toLowerCase())?.values ?? []),
        ),
      ],
    }))
    .filter((a) => a.values.length);
  const chosen = attributes
    .map((a) => ({ name: a.name, values: many(params[`a_${a.name}`]) }))
    .filter((a) => a.values.length);

  const products = await api.store.products({
    category,
    search: q,
    sort,
    page,
    pageSize: f.pageSize,
    minPrice: range?.min,
    maxPrice: range?.max,
    inStock: inStock || undefined,
    attrs: chosen.map((a) => `${a.name}:${a.values.join('|')}`).join(';') || undefined,
  });
  const pages = Math.ceil(products.total / products.pageSize);
  const base = active ? `/shop/${active.slug}` : '/shop';

  const href = (patch: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) for (const x of many(v)) u.append(k, x);
    for (const [k, v] of Object.entries(patch)) {
      u.delete(k);
      if (v) u.set(k, v);
    }
    const s = u.toString();
    return s ? `${base}?${s}` : base;
  };
  const filtersOn = !!(range || inStock || chosen.length);

  const filterForm = (
    <form action={base} className="space-y-7 text-sm">
      {q && <input type="hidden" name="q" value={q} />}
      <input type="hidden" name="sort" value={sort} />
      {f.showCategory && categories.length > 0 && (
        <fieldset>
          <legend className="mb-3 text-xs font-semibold tracking-[0.2em] uppercase opacity-60">Category</legend>
          <ul className="space-y-2">
            <li>
              <Link
                href={`/shop${q ? `?q=${encodeURIComponent(q)}` : ''}`}
                className={!active ? 'font-semibold text-brand' : 'hover:text-brand'}
              >
                All designs
              </Link>
            </li>
            {categories.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/shop/${c.slug}`}
                  className={active?.id === c.id ? 'font-semibold text-brand' : 'hover:text-brand'}
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      {f.showPrice && f.priceRanges.length > 0 && (
        <fieldset>
          <legend className="mb-3 text-xs font-semibold tracking-[0.2em] uppercase opacity-60">Price</legend>
          <div className="space-y-2">
            {f.priceRanges.map((r, i) => (
              <label key={r.label} className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="radio"
                  name="price"
                  value={i}
                  defaultChecked={priceIdx === String(i)}
                  className="accent-[var(--brand-primary)]"
                />
                {r.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {attributes.map((a) => (
        <fieldset key={a.name}>
          <legend className="mb-3 text-xs font-semibold tracking-[0.2em] uppercase opacity-60">{a.name}</legend>
          <div className="flex flex-wrap gap-2">
            {a.values.map((v) => (
              <label key={v} className="cursor-pointer">
                <input
                  type="checkbox"
                  name={`a_${a.name}`}
                  value={v}
                  defaultChecked={many(params[`a_${a.name}`]).includes(v)}
                  className="peer sr-only"
                />
                <span className="block rounded-full border border-stone-300 px-3 py-1.5 transition peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white">
                  {v}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {f.showInStock && (
        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            name="stock"
            value="1"
            defaultChecked={inStock}
            className="accent-[var(--brand-primary)]"
          />
          In stock only
        </label>
      )}
      <div className="flex gap-2">
        <button type="submit" className="btn-store flex-1 py-2.5">
          Apply
        </button>
        {filtersOn && (
          <Link
            href={q ? `${base}?q=${encodeURIComponent(q)}` : base}
            className="rounded-full px-4 py-2.5 text-sm opacity-70 hover:opacity-100"
          >
            Clear
          </Link>
        )}
      </div>
    </form>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-14">
      <nav className="mb-4 flex items-center gap-2 text-xs tracking-wide opacity-50" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span>/</span>
        <Link href="/shop">Shop</Link>
        {active && (
          <>
            <span>/</span>
            <span>{active.name}</span>
          </>
        )}
      </nav>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-4xl font-light sm:text-5xl">
            {q ? `“${q}”` : (active?.name ?? 'All designs')}
          </h1>
          <p className="mt-2 text-sm opacity-60">{products.total} designs</p>
        </div>
        {f.sorts.length > 1 && (
          <div className="no-scrollbar flex overflow-x-auto rounded-full bg-stone-100 p-1 text-sm">
            {f.sorts.map((s) => (
              <Link
                key={s}
                href={href({ sort: s, page: undefined })}
                className={`rounded-full px-4 py-1.5 whitespace-nowrap transition ${sort === s ? 'bg-white font-medium shadow-sm' : 'opacity-60 hover:opacity-100'}`}
              >
                {SORT_LABELS[s]}
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[220px_1fr]">
        <aside>
          <details className="group rounded-store border border-stone-200 bg-white p-4 lg:hidden">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
              Filters{filtersOn ? ' (on)' : ''}
              <span className="transition group-open:rotate-180">⌄</span>
            </summary>
            <div className="mt-5">{filterForm}</div>
          </details>
          <div className="sticky top-32 hidden lg:block">{filterForm}</div>
        </aside>
        <div>
          {products.items.length === 0 ? (
            <div className="rounded-store border border-dashed border-stone-300 py-24 text-center">
              <p className="font-display text-2xl">Nothing matches yet</p>
              <p className="mt-2 text-sm opacity-60">Try fewer filters, or browse another category.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3">
              {products.items.map((p) => (
                <ProductCard key={p.sku} product={p} showMoq={isB2B(config)} design={config.theme} />
              ))}
            </div>
          )}
          {pages > 1 && (
            <nav className="mt-16 flex items-center justify-center gap-2 text-sm" aria-label="Pages">
              {page > 1 && (
                <Link
                  href={href({ page: String(page - 1) })}
                  className="rounded-full px-5 py-2.5 ring-1 ring-stone-200 hover:ring-stone-400"
                >
                  Previous
                </Link>
              )}
              <span className="px-4 opacity-60">
                Page {page} of {pages}
              </span>
              {page < pages && (
                <Link href={href({ page: String(page + 1) })} className="btn-store px-5 py-2.5">
                  Next
                </Link>
              )}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
