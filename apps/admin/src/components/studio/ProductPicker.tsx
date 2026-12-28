import { useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';

/** Pick products by searching name or SKU; keeps the chosen order. */
export function ProductPicker({
  skus,
  onChange,
  max = 12,
}: {
  skus: string[];
  onChange: (s: string[]) => void;
  max?: number;
}) {
  const [search, setSearch] = useState('');
  const results = useQuery({
    queryKey: ['blog-product-search', search],
    queryFn: () => api.products.list({ search, pageSize: 8, status: 'ACTIVE' }),
    enabled: search.trim().length >= 2,
  });
  const picked = useQuery({
    queryKey: ['blog-product-picked', skus.join(',')],
    queryFn: async () => {
      const found = await Promise.all(skus.map((sku) => api.products.list({ search: sku, pageSize: 1 })));
      return new Map(found.flatMap((r) => r.items).map((p) => [p.sku, p]));
    },
    enabled: skus.length > 0,
  });

  return (
    <div>
      {skus.length > 0 && (
        <div className="mb-4 grid gap-2 sm:grid-cols-2">
          {skus.map((sku) => {
            const p = picked.data?.get(sku);
            return (
              <div key={sku} className="flex items-center gap-3 rounded-xl border border-ink-200 p-2">
                <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-ink-100">
                  {p?.images[0] && <img src={p.images[0].url} alt="" className="size-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink-900">{p?.name ?? sku}</p>
                  <p className="text-xs text-ink-500">{sku}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${sku}`}
                  className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-50 hover:text-ink-900"
                  onClick={() => onChange(skus.filter((s) => s !== sku))}
                >
                  <X className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {skus.length < max && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
          <input
            className="input pl-9"
            placeholder="Search products by name or SKU to add"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search.trim().length >= 2 && (
            <div className="absolute inset-x-0 top-full z-10 mt-1 max-h-72 overflow-auto rounded-xl border border-ink-200 bg-white shadow-lg">
              {results.isLoading && <p className="p-3 text-sm text-ink-400">Searching…</p>}
              {results.data?.items.length === 0 && <p className="p-3 text-sm text-ink-400">No products found</p>}
              {results.data?.items.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={skus.includes(p.sku)}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-ink-50 disabled:opacity-40"
                  onClick={() => {
                    onChange([...skus, p.sku]);
                    setSearch('');
                  }}
                >
                  <div className="size-9 shrink-0 overflow-hidden rounded-md bg-ink-100">
                    {p.images[0] && <img src={p.images[0].url} alt="" className="size-full object-cover" />}
                  </div>
                  <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                  <span className="text-xs text-ink-400">{p.sku}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
