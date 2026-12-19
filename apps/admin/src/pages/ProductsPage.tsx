import { formatInr } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet, Gem, Plus, ScanBarcode, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Badge, BrandDot, Card, cx, EmptyState, PageHeader, Segmented, Skeleton, Thumb } from '../components/ui';
import { api } from '../lib/api';
import { titleCase } from '../lib/format';
import { useSession } from '../lib/session';

export function ProductsPage() {
  const navigate = useNavigate();
  const { storefronts } = useSession();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.categories.list });
  const products = useQuery({
    queryKey: ['products', search, categoryId],
    queryFn: () =>
      api.products.list({ search: search || undefined, categoryId: categoryId || undefined, pageSize: 200 }),
  });
  const color = (id: string) => storefronts.find((s) => s.id === id)?.theme.colors?.primary;

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={`${products.data?.total ?? '…'} designs in the shared catalogue`}
        actions={
          <div className="flex gap-2">
            <Link to="/labels" className="btn-secondary">
              <ScanBarcode className="size-4" /> Labels
            </Link>
            <Link to="/products/import" className="btn-secondary">
              <FileSpreadsheet className="size-4" /> Import Excel
            </Link>
            <Link to="/products/new" className="btn-gold">
              <Plus className="size-4" /> New product
            </Link>
          </div>
        }
      />
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative lg:w-80">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
          <input
            className="input pl-9"
            placeholder="Search name or SKU"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="-mx-1 flex flex-1 gap-1 overflow-x-auto px-1">
          {[{ id: '', name: 'All' }, ...(categories.data ?? [])].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryId(c.id)}
              className={cx(
                'rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap transition',
                categoryId === c.id
                  ? 'bg-ink-900 text-white'
                  : 'bg-white text-ink-600 ring-1 ring-ink-200 hover:ring-ink-300',
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: 'grid', label: 'Grid' },
            { value: 'list', label: 'List' },
          ]}
        />
      </div>

      {products.isPending ? (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="aspect-[4/5]" />
          ))}
        </div>
      ) : !products.data?.items.length ? (
        <Card>
          <EmptyState
            icon={<Gem className="size-5" />}
            title="No products yet"
            action={
              <Link to="/products/new" className="btn-primary">
                Add your first product
              </Link>
            }
          >
            Add a design once and set its price, discount and MOQ for every brand.
          </EmptyState>
        </Card>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {products.data.items.map((p) => (
            <Link
              key={p.id}
              to={`/products/${p.id}`}
              className="group card overflow-hidden transition hover:-translate-y-0.5 hover:shadow-pop"
            >
              <div className="relative aspect-square bg-gradient-to-br from-gold-50 to-ink-100">
                {p.images[0] && (
                  <img
                    src={p.images[0].url}
                    alt=""
                    className="size-full object-cover transition duration-500 group-hover:scale-105"
                    loading="lazy"
                  />
                )}
                <div className="absolute top-2 left-2 flex gap-1">
                  {p.status !== 'ACTIVE' && <Badge>{titleCase(p.status)}</Badge>}
                  {p.stockQuantity <= 0 ? (
                    <Badge tone="bad">Out of stock</Badge>
                  ) : p.stockQuantity <= 5 ? (
                    <Badge tone="warn">{p.stockQuantity} left</Badge>
                  ) : null}
                </div>
              </div>
              <div className="p-3 sm:p-4">
                <p className="text-[11px] font-medium tracking-wider text-ink-400 uppercase">
                  {p.sku} · {p.category.name}
                </p>
                <p className="mt-0.5 truncate font-medium text-ink-900">{p.name}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="flex -space-x-1">
                    {p.storefronts.map((l) => (
                      <BrandDot key={l.storefrontId} color={color(l.storefrontId)} />
                    ))}
                  </span>
                  <span className="text-xs text-ink-500">{p.stockQuantity} pcs</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Card className="p-2 sm:p-2">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Cost</th>
                  <th>Stock</th>
                  <th>Brand prices</th>
                </tr>
              </thead>
              <tbody>
                {products.data.items.map((p) => (
                  <tr key={p.id} className="clickable" onClick={() => navigate(`/products/${p.id}`)}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Thumb url={p.images[0]?.url} />
                        <div>
                          <p className="font-medium">{p.name}</p>
                          <p className="text-xs text-ink-400">{p.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td>{p.category.name}</td>
                    <td className="tabular-nums">{formatInr(p.costPrice)}</td>
                    <td>{p.stockQuantity > 0 ? p.stockQuantity : <Badge tone="bad">0</Badge>}</td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {p.storefronts.map((l) => (
                          <Badge key={l.storefrontId} className="gap-1.5">
                            <BrandDot color={color(l.storefrontId)} className="size-2 ring-0" />
                            {formatInr(l.price)}
                          </Badge>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
