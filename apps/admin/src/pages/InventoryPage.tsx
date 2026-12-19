import { formatInr, type StockRow } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Boxes, IndianRupee, PackageX, Printer, Search, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Badge, Card, cx, Drawer, EmptyState, PageHeader, Segmented, Skeleton, Thumb } from '../components/ui';
import { api } from '../lib/api';
import { formatDateTime, titleCase } from '../lib/format';

type View = 'all' | 'low' | 'out';

function stockTone(q: number) {
  return q <= 0 ? 'bad' : q <= 5 ? 'warn' : 'good';
}

function Stat({ icon, label, value, hint }: { icon: ReactNode; label: string; value: ReactNode; hint?: string }) {
  return (
    <Card>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">{label}</p>
          <p className="mt-2 font-display text-2xl tabular-nums sm:text-3xl">{value}</p>
          {hint && <p className="mt-1 text-xs text-ink-400">{hint}</p>}
        </div>
        <span className="flex size-10 items-center justify-center rounded-xl bg-gold-50 text-gold-600">{icon}</span>
      </div>
    </Card>
  );
}

export function InventoryPage() {
  const [search, setSearch] = useState('');
  const [view, setView] = useState<View>('all');
  const [categoryId, setCategoryId] = useState('');
  const [selected, setSelected] = useState<StockRow | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const navigate = useNavigate();
  const togglePick = (sku: string) =>
    setPicked((cur) => {
      const next = new Set(cur);
      if (next.has(sku)) next.delete(sku);
      else next.add(sku);
      return next;
    });
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.categories.list });
  const stock = useQuery({
    queryKey: ['stock', search, view, categoryId],
    queryFn: () =>
      api.inventory.stock({
        search: search || undefined,
        categoryId: categoryId || undefined,
        outOfStock: view === 'out' || undefined,
        pageSize: 200,
      }),
  });
  const rows = (stock.data?.items ?? []).filter((r) => view !== 'low' || (r.quantity > 0 && r.quantity <= 5));
  const outCount = stock.data?.items.filter((r) => r.quantity <= 0).length ?? 0;

  return (
    <>
      <PageHeader
        title="Inventory"
        subtitle="One shared stock across every brand. Purchases add stock, orders take it out."
        actions={
          <Link to="/purchases" className="btn-gold">
            Stock in
          </Link>
        }
      />
      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <Stat
          icon={<Boxes className="size-5" />}
          label="Pieces in stock"
          value={stock.data ? stock.data.summary.totalPieces.toLocaleString('en-IN') : '—'}
        />
        <Stat
          icon={<IndianRupee className="size-5" />}
          label="Stock value"
          value={stock.data ? formatInr(stock.data.summary.totalValue) : '—'}
          hint="At purchase cost"
        />
        <Stat
          icon={<PackageX className="size-5" />}
          label="Out of stock"
          value={view === 'all' ? outCount : '—'}
          hint="Variants with zero pieces"
        />
      </div>

      <Card className="p-0 sm:p-0">
        <div className="flex flex-col gap-3 border-b border-ink-100 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="relative sm:w-72">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
            <input
              className="input pl-9"
              placeholder="SKU or product name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            className="input sm:w-48"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Category"
          >
            <option value="">All categories</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <div className="sm:ml-auto">
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { value: 'all', label: 'All' },
                { value: 'low', label: 'Running low' },
                { value: 'out', label: 'Out of stock' },
              ]}
            />
          </div>
        </div>

        {stock.isPending ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !rows.length ? (
          <EmptyState icon={<Boxes className="size-5" />} title="Nothing to show">
            {view === 'all' ? 'Add products, then record a purchase to bring stock in.' : 'Every item is well stocked.'}
          </EmptyState>
        ) : (
          <>
            <ul className="divide-y divide-ink-100 md:hidden">
              {rows.map((r) => (
                <li key={r.variantId} className="flex items-center pl-4">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-gold-500"
                    aria-label={`Select ${r.sku}`}
                    checked={picked.has(r.sku)}
                    onChange={() => togglePick(r.sku)}
                  />
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 px-4 py-3 text-left"
                    onClick={() => setSelected(r)}
                  >
                    <Thumb url={r.imageUrl} className="size-11" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{r.productName}</p>
                      <p className="truncate text-xs text-ink-500">
                        {r.sku}{' '}
                        {Object.values(r.attributes).length > 0 && `· ${Object.values(r.attributes).join(' / ')}`}
                      </p>
                    </div>
                    <Badge tone={stockTone(r.quantity)}>{r.quantity} pcs</Badge>
                  </button>
                </li>
              ))}
            </ul>
            <div className="table-wrap hidden px-2 pb-2 md:block">
              <table className="table">
                <thead>
                  <tr>
                    <th className="w-10">
                      <input
                        type="checkbox"
                        className="size-4 accent-gold-500"
                        aria-label="Select all shown"
                        checked={rows.length > 0 && rows.every((r) => picked.has(r.sku))}
                        onChange={(e) => setPicked(e.target.checked ? new Set(rows.map((r) => r.sku)) : new Set())}
                      />
                    </th>
                    <th>Product</th>
                    <th>SKU</th>
                    <th>Category</th>
                    <th className="text-right">In stock</th>
                    <th className="text-right">Cost / pc</th>
                    <th className="text-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.variantId} className="clickable" onClick={() => setSelected(r)}>
                      <td>
                        <input
                          type="checkbox"
                          onClick={(e) => e.stopPropagation()}
                          className="size-4 accent-gold-500"
                          aria-label={`Select ${r.sku}`}
                          checked={picked.has(r.sku)}
                          onChange={() => togglePick(r.sku)}
                        />
                      </td>
                      <td>
                        <span className="flex items-center gap-3">
                          <Thumb url={r.imageUrl} className="size-10" />
                          <span>
                            <span className="block font-medium">{r.productName}</span>
                            {Object.values(r.attributes).length > 0 && (
                              <span className="text-xs text-ink-400">{Object.values(r.attributes).join(' / ')}</span>
                            )}
                          </span>
                        </span>
                      </td>
                      <td className="font-mono text-xs">{r.sku}</td>
                      <td className="text-ink-500">{r.category}</td>
                      <td className="text-right">
                        <span className="inline-flex items-center gap-1.5">
                          {r.quantity > 0 && r.quantity <= 5 && <AlertTriangle className="size-3.5 text-amber-500" />}
                          <Badge tone={stockTone(r.quantity)}>{r.quantity}</Badge>
                        </span>
                      </td>
                      <td className="text-right tabular-nums text-ink-500">{formatInr(r.costPrice)}</td>
                      <td className="text-right font-medium tabular-nums">{formatInr(r.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
      {picked.size > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 lg:pl-64">
          <div className="flex items-center gap-3 rounded-2xl bg-ink-900 py-2 pr-2 pl-4 text-white shadow-pop">
            <span className="text-sm">{picked.size} selected</span>
            <button
              type="button"
              className="btn-ghost size-9 px-0 text-white/70 hover:bg-white/10 hover:text-white"
              aria-label="Clear selection"
              onClick={() => setPicked(new Set())}
            >
              <X className="size-4" />
            </button>
            <button
              type="button"
              className="btn-gold"
              onClick={() => navigate('/labels', { state: { items: [...picked].map((sku) => ({ sku, copies: 1 })) } })}
            >
              <Printer className="size-4" /> Print labels
            </button>
          </div>
        </div>
      )}
      <MovementsDrawer row={selected} onClose={() => setSelected(null)} />
    </>
  );
}

const MOVEMENT_LABEL: Record<string, string> = {
  PURCHASE: 'Purchase',
  SALE: 'Order',
  SALE_CANCELLED: 'Order cancelled',
  RETURN: 'Return',
  ADJUSTMENT: 'Adjustment',
};

function MovementsDrawer({ row, onClose }: { row: StockRow | null; onClose: () => void }) {
  const moves = useQuery({
    queryKey: ['movements', row?.variantId],
    queryFn: () => api.inventory.movements({ variantId: row!.variantId, pageSize: 100 }),
    enabled: !!row,
  });
  return (
    <Drawer
      open={!!row}
      onClose={onClose}
      title={row?.productName ?? ''}
      subtitle={row && `${row.sku} · ${row.quantity} pieces in stock`}
    >
      {row && (
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            <Thumb url={row.imageUrl} className="size-20" />
            <div className="text-sm">
              <p className="text-ink-500">{row.category}</p>
              {Object.entries(row.attributes).map(([k, v]) => (
                <p key={k}>
                  <span className="text-ink-500">{k}:</span> {v}
                </p>
              ))}
              <Link
                to={`/products/${row.productId}`}
                className="mt-1 inline-block font-medium text-gold-600 hover:text-gold-700"
              >
                Open product
              </Link>
            </div>
          </div>
          <div>
            <p className="label">Stock history</p>
            {moves.isPending ? (
              <Skeleton className="h-32 w-full" />
            ) : !moves.data?.length ? (
              <p className="text-sm text-ink-400">No movements yet.</p>
            ) : (
              <ol className="relative space-y-4 border-l border-ink-200 pl-5">
                {moves.data.map((m) => (
                  <li key={m.id} className="relative">
                    <span
                      className={cx(
                        'absolute top-1.5 -left-[25px] size-2.5 rounded-full ring-4 ring-white',
                        m.quantity > 0 ? 'bg-emerald-500' : 'bg-red-400',
                      )}
                    />
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-medium">{MOVEMENT_LABEL[m.type] ?? titleCase(m.type)}</p>
                      <p
                        className={cx(
                          'text-sm font-semibold tabular-nums',
                          m.quantity > 0 ? 'text-emerald-600' : 'text-red-500',
                        )}
                      >
                        {m.quantity > 0 ? '+' : ''}
                        {m.quantity}
                      </p>
                    </div>
                    <p className="text-xs text-ink-400">
                      {formatDateTime(m.createdAt)}
                      {m.createdBy && ` · ${m.createdBy.name}`}
                      {m.note && ` · ${m.note}`}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}
