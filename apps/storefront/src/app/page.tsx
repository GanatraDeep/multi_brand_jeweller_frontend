import type { StoreSort } from '@jeweller/api';
import Link from 'next/link';
import { ProductCard } from '@/components/ProductCard';
import { getStoreApi, getStoreConfig, isB2B } from '@/lib/store';

const SORTS: { value: StoreSort; label: string }[] = [
  { value: 'newest', label: 'New arrivals' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
];

type SearchParams = Promise<{ category?: string; sort?: string; page?: string }>;

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const config = await getStoreConfig();
  if (!config) return null;
  const params = await searchParams;
  const sort = (SORTS.find((s) => s.value === params.sort)?.value ?? 'newest') as StoreSort;
  const page = Math.max(1, Number(params.page) || 1);
  const api = await getStoreApi();
  const products = await api.store.products({ category: params.category, sort, page });
  const pages = Math.ceil(products.total / products.pageSize);

  const href = (patch: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const merged = { category: params.category, sort: params.sort, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    const s = q.toString();
    return s ? `/?${s}` : '/';
  };

  return (
    <>
      {config.theme.tagline && <p className="mb-6 text-center text-lg text-stone-600">{config.theme.tagline}</p>}
      <div className="mb-6 flex items-center justify-between">
        <p className="text-sm text-stone-500">{products.total} designs</p>
        <div className="flex gap-3 text-sm">
          {SORTS.map((s) => (
            <Link
              key={s.value}
              href={href({ sort: s.value, page: undefined })}
              className={sort === s.value ? 'font-semibold text-brand' : 'text-stone-600'}
            >
              {s.label}
            </Link>
          ))}
        </div>
      </div>
      {products.items.length === 0 ? (
        <p className="py-20 text-center text-stone-500">No products here yet.</p>
      ) : (
        <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
          {products.items.map((p) => (
            <ProductCard key={p.sku} product={p} showMoq={isB2B(config)} />
          ))}
        </div>
      )}
      {pages > 1 && (
        <div className="mt-10 flex justify-center gap-4 text-sm">
          {page > 1 && <Link href={href({ page: String(page - 1) })}>Previous</Link>}
          <span>
            Page {page} of {pages}
          </span>
          {page < pages && <Link href={href({ page: String(page + 1) })}>Next</Link>}
        </div>
      )}
    </>
  );
}
