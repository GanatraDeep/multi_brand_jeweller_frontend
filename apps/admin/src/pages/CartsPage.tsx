import { type CartRow, type CartState, formatInr } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { Search, ShoppingCart } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Pager } from '../components/ListControls';
import {
  Badge,
  Card,
  cx,
  Drawer,
  EmptyState,
  ErrorText,
  PageHeader,
  Segmented,
  Skeleton,
  Thumb,
} from '../components/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { useUrlPage } from '../lib/views';

const PAGE_SIZE = 25;
const STATE_TONE = { active: 'info', abandoned: 'warn', ordered: 'good' } as const;
const STATE_LABEL = { active: 'Active', abandoned: 'Abandoned', ordered: 'Ordered' } as const;
const HOURS = [
  { value: 1, label: '1 hour' },
  { value: 6, label: '6 hours' },
  { value: 24, label: '1 day' },
  { value: 72, label: '3 days' },
  { value: 168, label: '7 days' },
];

/** "3 h ago", "2 days ago". */
function ago(iso: string) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

export function CartsPage() {
  const { scope, scopedCompany, storefronts } = useSession();
  const brands = scopedCompany ? storefronts.filter((s) => s.companyId === scopedCompany.id) : storefronts;
  const [view, setView] = useState<'carts' | 'products'>('carts');
  const [storefrontId, setStorefrontId] = useState('');
  const [hours, setHours] = useState(24);
  const [days, setDays] = useState(30);
  const [state, setState] = useState<CartState | ''>('abandoned');
  const [search, setSearch] = useState('');
  const [total, setTotal] = useState<number>();
  const { page, pages, setPage } = useUrlPage(total, PAGE_SIZE);
  const [openId, setOpenId] = useState<string | null>(null);

  const insights = useQuery({
    queryKey: ['carts', 'insights', scope, storefrontId, hours, days],
    queryFn: () => api.carts.insights({ storefrontId: storefrontId || undefined, hours, days }),
    placeholderData: (prev) => prev,
  });
  const carts = useQuery({
    queryKey: ['carts', 'list', scope, storefrontId, hours, state, search, page],
    queryFn: () =>
      api.carts.list({
        storefrontId: storefrontId || undefined,
        hours,
        state: state || undefined,
        search: search || undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
    placeholderData: (prev) => prev,
    enabled: view === 'carts',
  });
  useEffect(() => {
    if (carts.data) setTotal(carts.data.total);
  }, [carts.data]);
  const reset =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };
  const i = insights.data;

  return (
    <>
      <PageHeader
        title="Carts"
        subtitle="What shoppers put in their bags on your websites, which carts were left behind and which became orders."
        actions={
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: 'carts', label: 'Carts' },
              { value: 'products', label: 'Products in carts' },
            ]}
          />
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select
          className="input h-10 w-auto"
          aria-label="Brand"
          value={storefrontId}
          onChange={(e) => reset(setStorefrontId)(e.target.value)}
        >
          <option value="">All websites</option>
          {brands.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-ink-600">
          Abandoned after
          <select className="input h-10 w-auto" value={hours} onChange={(e) => reset(setHours)(Number(e.target.value))}>
            {HOURS.map((h) => (
              <option key={h.value} value={h.value}>
                {h.label} without a change
              </option>
            ))}
          </select>
        </label>
        <label className="ml-auto flex items-center gap-2 text-sm text-ink-600">
          Totals for
          <select className="input h-10 w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            {[7, 30, 90, 365].map((d) => (
              <option key={d} value={d}>
                last {d} days
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Active carts" count={i?.active.count} value={i?.active.value} tone="text-sky-700" />
        <Tile label="Abandoned carts" count={i?.abandoned.count} value={i?.abandoned.value} tone="text-amber-700" />
        <Tile label="Became orders" count={i?.ordered.count} value={i?.ordered.value} tone="text-emerald-700" />
        <Card>
          <p className="text-xs font-semibold tracking-wider text-ink-500 uppercase">Carts to orders</p>
          <p className="mt-2 font-display text-3xl tabular-nums">{i ? `${i.conversion}%` : '…'}</p>
          <p className="mt-1 text-sm text-ink-500">of carts in the last {days} days</p>
        </Card>
      </div>

      {view === 'carts' ? (
        <Card className="p-0 sm:p-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
            <Segmented<CartState | ''>
              value={state}
              onChange={reset(setState)}
              options={[
                { value: 'abandoned', label: 'Abandoned' },
                { value: 'active', label: 'Active' },
                { value: 'ordered', label: 'Ordered' },
                { value: '', label: 'All' },
              ]}
            />
            <div className="relative ml-auto w-full sm:w-72">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
              <input
                className="input pl-9"
                placeholder="Customer, email, phone or SKU"
                value={search}
                onChange={(e) => reset(setSearch)(e.target.value)}
              />
            </div>
          </div>
          {carts.isPending ? (
            <Skeleton className="m-4 h-64" />
          ) : carts.error ? (
            <ErrorText error={carts.error} />
          ) : !carts.data?.items.length ? (
            <EmptyState icon={<ShoppingCart className="size-5" />} title="No carts here">
              Carts appear as soon as shoppers add something to their bag on a website.
            </EmptyState>
          ) : (
            <div className="table-wrap px-2">
              <table className="table">
                <thead>
                  <tr>
                    <th>Shopper</th>
                    <th>Website</th>
                    <th>Items</th>
                    <th className="text-right">Value</th>
                    <th>Last change</th>
                    <th>State</th>
                  </tr>
                </thead>
                <tbody>
                  {carts.data.items.map((c) => (
                    <tr key={c.id} className="cursor-pointer hover:bg-ink-50/60" onClick={() => setOpenId(c.id)}>
                      <td>
                        <Shopper c={c} />
                      </td>
                      <td className="text-sm">{c.storefront.name}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="flex -space-x-2">
                            {c.preview.map((p) => (
                              <Thumb key={p.sku} url={p.imageUrl} className="size-8 ring-2 ring-white" />
                            ))}
                          </div>
                          <span className="text-sm text-ink-600 tabular-nums">
                            {c.itemCount} pc{c.itemCount === 1 ? '' : 's'}
                            {c.lines > 1 && ` · ${c.lines} designs`}
                          </span>
                        </div>
                      </td>
                      <td className="text-right font-medium tabular-nums">{formatInr(c.value)}</td>
                      <td className="text-sm text-ink-500">{ago(c.lastActivityAt)}</td>
                      <td>
                        <Badge tone={STATE_TONE[c.state]}>
                          {c.sale ? `Ordered · ${c.sale.number}` : STATE_LABEL[c.state]}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="p-4">
            <Pager page={page} pages={pages} total={total ?? 0} onPage={setPage} />
          </div>
        </Card>
      ) : (
        <ProductsInCarts data={i} days={days} />
      )}
      {openId && <CartDrawer id={openId} hours={hours} onClose={() => setOpenId(null)} />}
    </>
  );
}

function Tile({ label, count, value, tone }: { label: string; count?: number; value?: number; tone: string }) {
  return (
    <Card>
      <p className="text-xs font-semibold tracking-wider text-ink-500 uppercase">{label}</p>
      <p className={cx('mt-2 font-display text-3xl tabular-nums', tone)}>{count ?? '…'}</p>
      <p className="mt-1 text-sm text-ink-500 tabular-nums">
        {value === undefined ? '' : `${formatInr(value)} in bags`}
      </p>
    </Card>
  );
}

function Shopper({ c }: { c: Pick<CartRow, 'customer'> }) {
  if (!c.customer) return <span className="text-sm text-ink-400">Guest (not signed in)</span>;
  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-medium">{c.customer.name}</p>
      <p className="truncate text-xs text-ink-500">{c.customer.email ?? c.customer.phone}</p>
    </div>
  );
}

function ProductsInCarts({ data, days }: { data?: import('@jeweller/api').CartInsights; days: number }) {
  if (!data) return <Skeleton className="h-64" />;
  if (!data.products.length)
    return (
      <Card>
        <EmptyState icon={<ShoppingCart className="size-5" />} title="Nothing added to carts yet">
          Products show here once shoppers add them to their bags.
        </EmptyState>
      </Card>
    );
  return (
    <Card
      className="p-0 sm:p-0"
      title={<span className="px-4 pt-4 block">Products added to carts in the last {days} days</span>}
    >
      <p className="px-4 pb-2 text-sm text-ink-500">
        Most often left behind first. Many carts with few orders can mean the price, photos or stock need a look.
      </p>
      <div className="table-wrap px-2">
        <table className="table">
          <thead>
            <tr>
              <th>Product</th>
              <th className="text-right">In carts</th>
              <th className="text-right">Ordered</th>
              <th className="text-right">Left behind</th>
              <th>Carts to orders</th>
              <th className="text-right">Pieces</th>
            </tr>
          </thead>
          <tbody>
            {data.products.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link to={`/products/${p.id}`} className="flex items-center gap-3 hover:text-gold-700">
                    <Thumb url={p.imageUrl} className="size-9" />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{p.name}</span>
                      <span className="font-mono text-xs text-ink-500">{p.sku}</span>
                    </span>
                  </Link>
                </td>
                <td className="text-right tabular-nums">{p.carts}</td>
                <td className="text-right tabular-nums text-emerald-700">{p.ordered}</td>
                <td className="text-right tabular-nums text-amber-700">{p.abandoned}</td>
                <td className="w-48">
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-100">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${p.conversion}%` }} />
                    </div>
                    <span className="w-10 text-right text-xs tabular-nums text-ink-600">{p.conversion}%</span>
                  </div>
                </td>
                <td className="text-right tabular-nums">{p.quantity}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function CartDrawer({ id, hours, onClose }: { id: string; hours: number; onClose: () => void }) {
  const cart = useQuery({ queryKey: ['carts', 'one', id, hours], queryFn: () => api.carts.get(id, hours) });
  const c = cart.data;
  return (
    <Drawer
      open
      onClose={onClose}
      title={c ? (c.customer?.name ?? 'Guest cart') : 'Cart'}
      subtitle={
        c &&
        `${c.storefront.name} · started ${new Date(c.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`
      }
    >
      {!c ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={STATE_TONE[c.state]}>{STATE_LABEL[c.state]}</Badge>
            <span className="text-sm text-ink-500">Last change {ago(c.lastActivityAt)}</span>
            {c.code && <Badge tone="gold">Coupon {c.code}</Badge>}
          </div>
          {c.customer && (
            <div className="rounded-xl bg-ink-50 p-3 text-sm">
              <Link to={`/customers?open=${c.customer.id}`} className="font-medium hover:text-gold-700">
                {c.customer.name}
              </Link>
              <p className="text-ink-500">{[c.customer.email, c.customer.phone].filter(Boolean).join(' · ')}</p>
            </div>
          )}
          {c.sale && (
            <Link
              to={`/orders?open=${c.sale.id}`}
              className="block rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800 hover:bg-emerald-100"
            >
              Became order {c.sale.number} · {formatInr(c.sale.total)}
            </Link>
          )}
          <ul className="divide-y divide-ink-100">
            {c.items.map((i) => (
              <li key={i.sku} className="flex items-center gap-3 py-2.5">
                <Thumb url={i.imageUrl} className="size-11" />
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/products/${i.productId}`}
                    className="block truncate text-sm font-medium hover:text-gold-700"
                  >
                    {i.name} {i.variant && <span className="text-ink-400">· {i.variant}</span>}
                  </Link>
                  <p className="font-mono text-xs text-ink-500">
                    {i.sku}
                    {i.stock !== null && ` · ${i.stock} in stock`}
                  </p>
                </div>
                <div className="text-right text-sm tabular-nums">
                  <p>
                    {i.quantity} × {formatInr(i.unitPrice)}
                  </p>
                  <p className="font-medium">{formatInr(i.quantity * i.unitPrice)}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex justify-between border-t border-ink-100 pt-3 font-medium">
            <span>Bag value</span>
            <span className="tabular-nums">{formatInr(c.value)}</span>
          </div>
        </div>
      )}
    </Drawer>
  );
}
