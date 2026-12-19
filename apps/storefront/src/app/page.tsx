import type { StoreSort } from '@jeweller/api';
import Link from 'next/link';
import { ProductCard } from '@/components/ProductCard';
import { getStoreApi, getStoreConfig, isB2B } from '@/lib/store';

const SORTS: { value: StoreSort; label: string }[] = [
  { value: 'newest', label: 'New arrivals' },
  { value: 'price_asc', label: 'Price ↑' },
  { value: 'price_desc', label: 'Price ↓' },
];

type SearchParams = Promise<{ category?: string; sort?: string; page?: string }>;

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const config = await getStoreConfig();
  if (!config) return null;
  const params = await searchParams;
  const sort = (SORTS.find((s) => s.value === params.sort)?.value ?? 'newest') as StoreSort;
  const page = Math.max(1, Number(params.page) || 1);
  const api = await getStoreApi();
  const [products, categories] = await Promise.all([
    api.store.products({ category: params.category, sort, page }),
    api.store.categories(),
  ]);
  const pages = Math.ceil(products.total / products.pageSize);
  const b2b = isB2B(config);
  const activeCategory = categories.find((c) => c.slug === params.category);

  const href = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const merged = { category: params.category, sort: params.sort, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    const s = q.toString();
    return `${s ? `/?${s}` : '/'}#collection`;
  };

  const perks = b2b
    ? [
        'Factory-direct wholesale rates',
        `MOQ from ${config.defaultMoq} pieces`,
        'New designs every week',
        'Dispatch in 48 hours',
      ]
    : ['Skin-friendly, nickel-free', 'Anti-tarnish finish', 'Free shipping on prepaid', '7-day easy returns'];

  return (
    <>
      {!params.category && page === 1 && (
        <section className="relative overflow-hidden bg-brand-deep text-white">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.22),transparent_55%)]" />
          <div className="absolute -right-24 -bottom-24 size-[28rem] rounded-full border border-white/10" />
          <div className="absolute -right-8 -bottom-8 size-[18rem] rounded-full border border-white/10" />
          <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:py-32">
            <p className="text-xs font-semibold tracking-[0.3em] text-white/70 uppercase">
              {b2b ? 'For retailers & resellers' : 'The new collection'}
            </p>
            <h1 className="mt-5 max-w-2xl font-display text-4xl leading-[1.05] font-light sm:text-6xl lg:text-7xl">
              {config.theme.tagline ??
                (b2b ? 'Trend-led jewellery, priced for your shop' : 'Everyday jewellery, made to be noticed')}
            </h1>
            <p className="mt-6 max-w-lg text-base text-white/75 sm:text-lg">
              {b2b
                ? 'Hundreds of ready-stock designs at wholesale prices, updated every week.'
                : 'Handpicked designs with a premium finish, at prices that let you collect them all.'}
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link
                href="#collection"
                className="rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-stone-900 shadow-lg transition hover:bg-stone-100"
              >
                {b2b ? 'Browse catalogue' : 'Shop the collection'}
              </Link>
              {categories[0] && (
                <Link
                  href={href({ category: categories[0].slug })}
                  className="rounded-full border border-white/30 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  {categories[0].name}
                </Link>
              )}
            </div>
          </div>
        </section>
      )}

      {!params.category && page === 1 && (
        <section className="border-b border-stone-200/70 bg-white">
          <ul className="no-scrollbar mx-auto flex max-w-7xl gap-8 overflow-x-auto px-4 py-5 text-sm whitespace-nowrap text-stone-600 sm:justify-between sm:px-6">
            {perks.map((p) => (
              <li key={p} className="flex items-center gap-2.5">
                <span className="size-1.5 rounded-full bg-brand" />
                {p}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!params.category && page === 1 && categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20">
          <p className="text-xs font-semibold tracking-[0.25em] text-brand uppercase">Shop by category</p>
          <div className="no-scrollbar -mx-4 mt-6 flex snap-x gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            {categories.map((c) => (
              <Link
                key={c.id}
                href={href({ category: c.slug, page: undefined })}
                className="group relative aspect-[4/5] w-44 shrink-0 snap-start overflow-hidden rounded-2xl bg-gradient-to-br from-brand-soft to-stone-200 sm:w-auto"
              >
                {c.imageUrl && (
                  <img
                    src={c.imageUrl}
                    alt=""
                    className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-105"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/0" />
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <p className="font-display text-xl text-white sm:text-2xl">{c.name}</p>
                  <p className="mt-0.5 text-xs tracking-wide text-white/80">Explore →</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section id="collection" className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-14 sm:px-6 sm:pt-20">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-[0.25em] text-brand uppercase">{products.total} designs</p>
            <h2 className="mt-2 font-display text-3xl font-light sm:text-4xl">
              {activeCategory?.name ?? 'The collection'}
            </h2>
          </div>
          <div className="flex rounded-full bg-stone-100 p-1 text-sm">
            {SORTS.map((s) => (
              <Link
                key={s.value}
                href={href({ sort: s.value, page: undefined })}
                className={`rounded-full px-4 py-1.5 transition ${sort === s.value ? 'bg-white font-medium text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-900'}`}
              >
                {s.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="no-scrollbar -mx-4 mt-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          <Link
            href={href({ category: undefined, page: undefined })}
            className={`rounded-full px-5 py-2 text-sm whitespace-nowrap ring-1 transition ${!params.category ? 'bg-stone-900 text-white ring-stone-900' : 'bg-white text-stone-600 ring-stone-200 hover:ring-stone-400'}`}
          >
            All
          </Link>
          {categories.map((c) => (
            <Link
              key={c.id}
              href={href({ category: c.slug, page: undefined })}
              className={`rounded-full px-5 py-2 text-sm whitespace-nowrap ring-1 transition ${params.category === c.slug ? 'bg-stone-900 text-white ring-stone-900' : 'bg-white text-stone-600 ring-stone-200 hover:ring-stone-400'}`}
            >
              {c.name}
            </Link>
          ))}
        </div>

        {products.items.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-stone-300 py-24 text-center">
            <p className="font-display text-2xl">New designs are on their way</p>
            <p className="mt-2 text-sm text-stone-500">Check back soon, or browse another category.</p>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
            {products.items.map((p) => (
              <ProductCard key={p.sku} product={p} showMoq={b2b} />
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
            <span className="px-4 text-stone-500">
              Page {page} of {pages}
            </span>
            {page < pages && (
              <Link
                href={href({ page: String(page + 1) })}
                className="rounded-full bg-stone-900 px-5 py-2.5 text-white hover:bg-stone-800"
              >
                Next
              </Link>
            )}
          </nav>
        )}
      </section>
    </>
  );
}
