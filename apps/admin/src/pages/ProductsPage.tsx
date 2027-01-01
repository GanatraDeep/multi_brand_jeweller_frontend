import { formatInr, type Product, type ProductBulkAction, type ProductStatus } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Boxes,
  CheckCircle2,
  FileEdit,
  FilePen,
  FileSpreadsheet,
  Gem,
  Plus,
  ScanBarcode,
  Search,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { FilterSelect } from '../components/FilterSelect';
import { BarButton, type ColumnDef, Pager, SelectionBar, ViewMenu } from '../components/ListControls';
import { Badge, BrandDot, Card, cx, EmptyState, PageHeader, Skeleton, Thumb } from '../components/ui';
import { api } from '../lib/api';
import { useCatalogueSettings } from '../lib/catalogue';
import { formatDate, titleCase } from '../lib/format';
import { useSession } from '../lib/session';
import { useListView, useUrlPage } from '../lib/views';

const COLUMNS: ColumnDef[] = [
  { key: 'sku', label: 'SKU' },
  { key: 'category', label: 'Category' },
  { key: 'status', label: 'Status' },
  { key: 'cost', label: 'Cost' },
  { key: 'stock', label: 'Stock' },
  { key: 'variants', label: 'Variants' },
  { key: 'prices', label: 'Brand prices' },
  { key: 'updated', label: 'Updated' },
];

const STATUSES = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'ARCHIVED', label: 'Archived' },
];

const GRID = {
  none: 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4',
  sm: 'grid-cols-3 md:grid-cols-4 xl:grid-cols-6',
  md: 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4',
  lg: 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3',
};
const THUMB = { none: '', sm: 'size-9', md: 'size-12', lg: 'size-20' };

export function ProductsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { storefronts } = useSession();
  const [params, setParams] = useSearchParams();
  const search = params.get('q') ?? '';
  const categoryId = params.get('category') ?? '';
  const status = (params.get('status') ?? '') as ProductStatus | '';
  const { view, set, reset } = useListView('products', {
    layout: 'grid',
    imageSize: 'md',
    columns: ['sku', 'category', 'cost', 'stock', 'prices'],
    pageSize: 24,
  });
  const [total, setTotal] = useState<number>();
  const { page, pages, setPage } = useUrlPage(total, view.pageSize);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);

  const setParam = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        next.delete('page');
        return next;
      },
      { replace: true },
    );

  const categories = useQuery({ queryKey: ['categories'], queryFn: api.categories.list });
  const products = useQuery({
    queryKey: ['products', search, categoryId, status, page, view.pageSize],
    queryFn: () =>
      api.products.list({
        search: search || undefined,
        categoryId: categoryId || undefined,
        status: status || undefined,
        page,
        pageSize: view.pageSize,
      }),
    placeholderData: (prev) => prev,
  });
  useEffect(() => {
    if (products.data) setTotal(products.data.total);
  }, [products.data]);
  const items = products.data?.items ?? [];
  const color = (id: string) => storefronts.find((s) => s.id === id)?.theme.colors?.primary;
  const show = (key: string) => view.columns.includes(key);

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const allOnPage = items.length > 0 && items.every((p) => selected.has(p.id));
  const togglePage = () =>
    setSelected((s) => {
      const next = new Set(s);
      for (const p of items) {
        if (allOnPage) next.delete(p.id);
        else next.add(p.id);
      }
      return next;
    });

  const { directProductAdd } = useCatalogueSettings();
  const bulk = useMutation({
    mutationFn: (action: ProductBulkAction) => api.products.bulk(action, [...selected]),
    onSuccess: (r, action) => {
      const msg =
        action === 'delete'
          ? `${r.deleted} deleted${r.archived ? `, ${r.archived} archived because they have orders or stock history` : ''}`
          : `${r.updated} products updated`;
      toast.success(msg);
      setSelected(new Set());
      setConfirmDelete(false);
      // Stay on this page; if it no longer exists the pager moves to the last one.
      void qc.invalidateQueries({ queryKey: ['products'] });
    },
    onSettled: () => setConfirmDelete(false),
  });

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={`${products.data?.total ?? '…'} designs in the shared catalogue`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/labels" className="btn-secondary">
              <ScanBarcode className="size-4" /> Labels
            </Link>
            {directProductAdd && (
              <Link to="/products/import" className="btn-secondary">
                <FileSpreadsheet className="size-4" /> Import Excel
              </Link>
            )}
            <Link to="/products/update" className="btn-secondary">
              <FilePen className="size-4" /> Bulk update
            </Link>
            {directProductAdd ? (
              <Link to="/products/new" className="btn-gold">
                <Plus className="size-4" /> New product
              </Link>
            ) : (
              <Link to="/purchases" state={{ create: true }} className="btn-gold">
                <Plus className="size-4" /> Add through a purchase
              </Link>
            )}
          </div>
        }
      />
      {/* Phones: search and View on the first row, the two filters on the second. */}
      <div className="mb-5 flex flex-wrap items-center gap-2 lg:flex-nowrap">
        <div className="relative min-w-0 flex-1 lg:max-w-md">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
          <input
            className="input pl-9"
            placeholder="Search name or SKU"
            value={search}
            onChange={(e) => setParam('q', e.target.value)}
          />
        </div>
        <div className="order-1 flex w-full gap-2 lg:order-none lg:w-auto">
          <FilterSelect
            className="min-w-0 flex-1 lg:w-56 lg:flex-none"
            label="Category"
            allLabel="All categories"
            value={categoryId}
            onChange={(v) => setParam('category', v)}
            options={(categories.data ?? []).map((c) => ({
              value: c.id,
              label: c.name,
              // Counts cover the whole category, so they would be wrong next to another filter.
              count: search || status ? undefined : c._count?.products,
            }))}
          />
          <FilterSelect
            className="min-w-0 flex-1 lg:w-40 lg:flex-none"
            align="right"
            label="Status"
            allLabel="Any status"
            value={status}
            onChange={(v) => setParam('status', v)}
            options={STATUSES}
          />
        </div>
        <div className="lg:ml-auto">
          <ViewMenu view={view} onChange={set} onReset={reset} columns={COLUMNS} />
        </div>
      </div>

      {products.isPending ? (
        <div className={cx('grid gap-4', GRID[view.imageSize])}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="aspect-[4/5]" />
          ))}
        </div>
      ) : !items.length ? (
        <Card>
          <EmptyState
            icon={<Gem className="size-5" />}
            title={search || categoryId || status ? 'Nothing matches these filters' : 'No products yet'}
            action={
              !(search || categoryId || status) && (
                <Link
                  to={directProductAdd ? '/products/new' : '/purchases'}
                  state={directProductAdd ? undefined : { create: true }}
                  className="btn-primary"
                >
                  Add your first product
                </Link>
              )
            }
          >
            Add a design once and set its price, discount and MOQ for every brand.
          </EmptyState>
        </Card>
      ) : view.layout === 'grid' ? (
        <div className={cx('grid gap-3 sm:gap-4', GRID[view.imageSize])}>
          {items.map((p) => (
            <ProductCard
              key={p.id}
              p={p}
              size={view.imageSize}
              selected={selected.has(p.id)}
              onToggle={() => toggle(p.id)}
              color={color}
            />
          ))}
        </div>
      ) : (
        <Card className="p-2 sm:p-2">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th className="w-10">
                    <input
                      type="checkbox"
                      className="accent-gold-500"
                      checked={allOnPage}
                      onChange={togglePage}
                      aria-label="Select page"
                    />
                  </th>
                  <th>Product</th>
                  {COLUMNS.filter((c) => show(c.key)).map((c) => (
                    <th key={c.key} className={c.key === 'cost' || c.key === 'stock' ? 'text-right' : undefined}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((p) => (
                  <tr
                    key={p.id}
                    className={cx('clickable', selected.has(p.id) && 'bg-gold-50/60')}
                    onClick={() => navigate(`/products/${p.id}`)}
                  >
                    <td>
                      <input
                        type="checkbox"
                        className="accent-gold-500"
                        checked={selected.has(p.id)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggle(p.id)}
                        aria-label={`Select ${p.name}`}
                      />
                    </td>
                    <td>
                      <div className="flex items-center gap-3">
                        {view.imageSize !== 'none' && (
                          <Thumb url={p.images[0]?.url} className={THUMB[view.imageSize]} />
                        )}
                        <p className="font-medium">{p.name}</p>
                      </div>
                    </td>
                    {show('sku') && <td className="font-mono text-xs text-ink-500">{p.sku}</td>}
                    {show('category') && <td>{p.category.name}</td>}
                    {show('status') && (
                      <td>
                        <Badge tone={p.status === 'ACTIVE' ? 'good' : p.status === 'DRAFT' ? 'neutral' : 'warn'}>
                          {titleCase(p.status)}
                        </Badge>
                      </td>
                    )}
                    {show('cost') && <td className="text-right tabular-nums">{formatInr(p.costPrice)}</td>}
                    {show('stock') && (
                      <td className="text-right">
                        <StockBadge p={p} />
                      </td>
                    )}
                    {show('variants') && <td className="text-xs text-ink-500">{variantText(p)}</td>}
                    {show('prices') && (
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
                    )}
                    {show('updated') && <td className="text-ink-500">{formatDate(p.updatedAt)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <Pager page={page} pages={pages} total={products.data?.total ?? 0} onPage={setPage} />

      <SelectionBar count={selected.size} onClear={() => setSelected(new Set())}>
        <BarButton onClick={() => bulk.mutate('activate')} disabled={bulk.isPending}>
          <CheckCircle2 className="size-4" /> Activate
        </BarButton>
        <BarButton onClick={() => bulk.mutate('draft')} disabled={bulk.isPending}>
          <FileEdit className="size-4" /> Draft
        </BarButton>
        <BarButton onClick={() => bulk.mutate('archive')} disabled={bulk.isPending}>
          <Archive className="size-4" /> Archive
        </BarButton>
        <BarButton onClick={() => bulk.mutate('untrackStock')} disabled={bulk.isPending}>
          <Boxes className="size-4" /> Stock off
        </BarButton>
        <BarButton onClick={() => bulk.mutate('trackStock')} disabled={bulk.isPending}>
          <Boxes className="size-4" /> Stock on
        </BarButton>
        {confirmDelete ? (
          <BarButton danger onClick={() => bulk.mutate('delete')} disabled={bulk.isPending}>
            <Trash2 className="size-4" /> Yes, delete {selected.size}
          </BarButton>
        ) : (
          <BarButton danger onClick={() => setConfirmDelete(true)}>
            <Trash2 className="size-4" /> Delete
          </BarButton>
        )}
      </SelectionBar>
    </>
  );
}

const variantText = (p: Product) => {
  const opts = Object.entries(p.options ?? {});
  if (opts.length) return opts.map(([k, v]) => `${k}: ${v.join(', ')}`).join(' · ');
  return p.variants.length > 1 ? `${p.variants.length} SKUs` : '—';
};

function StockBadge({ p }: { p: Product }) {
  if (!p.trackStock) return <Badge tone="info">Not tracked</Badge>;
  if (p.stockQuantity <= 0) return <Badge tone="bad">0</Badge>;
  if (p.stockQuantity <= 5) return <Badge tone="warn">{p.stockQuantity}</Badge>;
  return <span className="tabular-nums">{p.stockQuantity}</span>;
}

function ProductCard({
  p,
  size,
  selected,
  onToggle,
  color,
}: {
  p: Product;
  size: 'none' | 'sm' | 'md' | 'lg';
  selected: boolean;
  onToggle: () => void;
  color: (id: string) => string | undefined;
}) {
  return (
    <div
      className={cx(
        'group card relative overflow-hidden transition hover:-translate-y-0.5 hover:shadow-pop',
        selected && 'ring-2 ring-gold-400',
      )}
    >
      <label className="absolute top-2 right-2 z-10 flex size-7 cursor-pointer items-center justify-center rounded-lg bg-white/90 shadow-sm">
        <input
          type="checkbox"
          className="accent-gold-500"
          checked={selected}
          onChange={onToggle}
          aria-label={`Select ${p.name}`}
        />
      </label>
      <Link to={`/products/${p.id}`} className="block">
        {size !== 'none' && (
          <div className="relative aspect-square bg-gradient-to-br from-gold-50 to-ink-100">
            {p.images[0] && (
              <img
                src={p.images[0].url}
                alt=""
                className="size-full object-cover transition duration-500 group-hover:scale-105"
                loading="lazy"
              />
            )}
            <div className="absolute top-2 left-2 flex flex-wrap gap-1">
              {p.status !== 'ACTIVE' && <Badge>{titleCase(p.status)}</Badge>}
              {p.trackStock && p.stockQuantity <= 0 && <Badge tone="bad">Out of stock</Badge>}
              {p.trackStock && p.stockQuantity > 0 && p.stockQuantity <= 5 && (
                <Badge tone="warn">{p.stockQuantity} left</Badge>
              )}
            </div>
          </div>
        )}
        <div className={size === 'sm' ? 'p-2.5' : 'p-3 sm:p-4'}>
          <p className="truncate text-[11px] font-medium tracking-wider text-ink-400 uppercase">
            {p.sku} · {p.category.name}
          </p>
          <p className={cx('mt-0.5 truncate font-medium text-ink-900', size === 'sm' && 'text-sm')}>{p.name}</p>
          {size !== 'sm' && (
            <div className="mt-2 flex items-center justify-between">
              <span className="flex -space-x-1">
                {p.storefronts.map((l) => (
                  <BrandDot key={l.storefrontId} color={color(l.storefrontId)} />
                ))}
              </span>
              <span className="text-xs text-ink-500">{p.trackStock ? `${p.stockQuantity} pcs` : 'Not tracked'}</span>
            </div>
          )}
        </div>
      </Link>
    </div>
  );
}
