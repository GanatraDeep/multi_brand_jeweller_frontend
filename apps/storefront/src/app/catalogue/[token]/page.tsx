import { ApiError } from '@jeweller/api';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getStoreApi } from '@/lib/store';
import { inr } from '@/lib/storeClient';

export const metadata: Metadata = { title: 'Your catalogue', robots: { index: false } };

const PAGE_SIZE = 60;
const count = (n: number) => n.toLocaleString('en-IN');

type Params = { q?: string; category?: string; page?: string };

/** The photo catalogue a customer opens from WhatsApp: every design of their order, a page at a time. */
export default async function CataloguePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Params>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const search = query.q?.trim() || undefined;
  const page = Math.max(1, Math.floor(Number(query.page)) || 1);
  const c = await (await getStoreApi()).store
    .catalogue(token, { search, category: query.category, page, pageSize: PAGE_SIZE })
    .catch((e) => {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    });
  const pages = Math.max(1, Math.ceil(c.total / PAGE_SIZE));
  const link = (patch: Params) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: search, category: query.category, ...patch })) if (v) q.set(k, v);
    const s = q.toString();
    return `/catalogue/${token}${s ? `?${s}` : ''}`;
  };
  const chip = (active: boolean) =>
    `shrink-0 rounded-full border px-4 py-2 text-sm transition ${active ? 'border-brand bg-brand text-white' : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-light sm:text-4xl">{c.title}</h1>
          <p className="mt-2 text-sm opacity-70">
            {c.customerName && `For ${c.customerName} · `}
            {count(c.itemCount)} designs
            {c.pieceCount !== null && ` · ${count(c.pieceCount)} pieces`}
            {c.amount !== null && ` · ${inr(c.amount)}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {c.files.map((f) => (
            <a key={f.url} href={f.url} className="btn-store" target="_blank" rel="noreferrer">
              Download PDF{f.parts > 1 && ` ${f.part}/${f.parts}`} ({Math.max(1, Math.round(f.bytes / 1048576))} MB)
            </a>
          ))}
        </div>
      </header>

      <form action={`/catalogue/${token}`} className="mt-6">
        {query.category && <input type="hidden" name="category" value={query.category} />}
        <input
          name="q"
          type="search"
          defaultValue={search}
          placeholder="Search by name or SKU"
          aria-label="Search this catalogue"
          className="h-11 w-full rounded-full border border-stone-200 bg-white px-5 text-sm outline-none focus:border-brand sm:max-w-sm"
        />
      </form>
      {c.categories.length > 1 && (
        <nav className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4" aria-label="Categories">
          <Link href={link({ category: undefined })} className={chip(!query.category)}>
            All
          </Link>
          {c.categories.map((x) => (
            <Link key={x.name} href={link({ category: x.name })} className={chip(query.category === x.name)}>
              {x.name} <span className="opacity-60">{count(x.count)}</span>
            </Link>
          ))}
        </nav>
      )}

      {c.items.length === 0 ? (
        <p className="py-20 text-center opacity-60">No designs match your search.</p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-5">
          {c.items.map((i) => (
            <li key={i.sku} className="overflow-hidden rounded-store border border-stone-200 bg-white text-stone-900">
              {i.imageUrl ? (
                <a href={i.fullImageUrl ?? i.imageUrl} target="_blank" rel="noreferrer">
                  <img
                    src={i.imageUrl}
                    alt={i.name}
                    loading="lazy"
                    className="aspect-square w-full bg-white object-contain"
                  />
                </a>
              ) : (
                <span className="grid aspect-square place-items-center bg-stone-100 text-xs text-stone-400">
                  No photo
                </span>
              )}
              <div className="p-3 text-sm">
                <p className="font-semibold">{i.sku}</p>
                <p className="line-clamp-2 text-xs text-stone-500">{[i.name, i.variant].filter(Boolean).join(' · ')}</p>
                {(i.price !== null || i.quantity !== null) && (
                  <p className="mt-1.5 flex justify-between gap-2">
                    <span className="font-semibold text-brand">{i.price !== null && inr(i.price)}</span>
                    {i.quantity !== null && <span className="text-stone-600">{count(i.quantity)} pcs</span>}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav className="mt-10 flex items-center justify-between gap-4 text-sm" aria-label="Pages">
          {page > 1 ? (
            <Link href={link({ page: String(page - 1) })} className={chip(false)}>
              Previous
            </Link>
          ) : (
            <span />
          )}
          <span className="opacity-70">
            Page {count(page)} of {count(pages)}
          </span>
          {page < pages ? (
            <Link href={link({ page: String(page + 1) })} className={chip(true)}>
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
