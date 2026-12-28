import { type Dashboard, formatInr } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  Boxes,
  ClipboardList,
  Gauge,
  HandCoins,
  type LucideIcon,
  PackageX,
  Receipt,
  ShoppingBag,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DashboardEditor } from '../components/DashboardEditor';
import { Badge, BrandDot, Card, cx, EmptyState, ErrorText, Skeleton, Thumb } from '../components/ui';
import { api } from '../lib/api';
import { CARDS, type CardKey, PANELS, type PanelKey, PERIODS, readLayout } from '../lib/dashboard';
import { compactInr, formatDate, paymentTone, statusTone, titleCase } from '../lib/format';
import { useSession } from '../lib/session';

const SALES = '#b5862f';
const PURCHASES = '#3f6ea8';

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function DashboardPage() {
  const { me, scope, scopedCompany } = useSession();
  const layout = readLayout(me.preferences?.dashboard);
  const [days, setDays] = useState(layout.days);
  const [editing, setEditing] = useState(false);
  const dash = useQuery({ queryKey: ['dashboard', scope, days], queryFn: () => api.dashboard.get(days) });
  const d = dash.data;

  return (
    <>
      <header className="relative overflow-hidden rounded-3xl bg-ink-950 px-5 pt-6 pb-24 text-white sm:px-8 sm:pt-8">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(60rem_24rem_at_85%_-30%,rgb(201_164_95/0.45),transparent_65%),radial-gradient(40rem_20rem_at_0%_120%,rgb(143_109_49/0.3),transparent_60%)]"
        />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm text-gold-200">
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
            </p>
            <h1 className="mt-1 font-display text-3xl font-medium tracking-tight sm:text-4xl">
              {greeting()}, {me.name.split(' ')[0]}
            </h1>
            <p className="mt-1.5 text-sm text-ink-300">
              {scopedCompany?.name ?? 'All brands together'} · {days === 365 ? 'last year' : `last ${days} days`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-white/10 p-1">
              {PERIODS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  aria-pressed={days === p.value}
                  onClick={() => setDays(p.value)}
                  className={cx(
                    'rounded-lg px-3 py-1.5 text-sm font-medium transition',
                    days === p.value ? 'bg-white text-ink-950 shadow-sm' : 'text-ink-300 hover:text-white',
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-medium transition hover:bg-white/20"
            >
              <SlidersHorizontal className="size-4" /> Customise
            </button>
          </div>
        </div>
      </header>

      <div className="relative -mt-16 px-3 sm:px-5">
        {layout.cards.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-[repeat(auto-fit,minmax(11.5rem,1fr))]">
            {layout.cards.map((key, i) => (
              <Stat key={key} k={key} d={d} days={days} wide={i === 0 && layout.cards.length % 2 === 1} />
            ))}
          </div>
        )}
        {layout.cards.length === 0 && <div className="h-16" />}
      </div>
      <ErrorText error={dash.error} />

      {/* Panels share each row and stretch to fill it, whatever is switched on. */}
      <div className="mt-4 flex flex-wrap gap-4 sm:mt-5 sm:gap-5">
        {layout.panels.map((key) => (
          <div
            key={key}
            className={cx(
              'flex min-w-0 basis-full flex-col *:flex-1',
              PANELS.find((p) => p.key === key)?.wide ? 'lg:flex-[2_1_56%]' : 'lg:flex-[1_1_30%]',
            )}
          >
            <Panel k={key} d={d} />
          </div>
        ))}
      </div>

      <DashboardEditor
        open={editing}
        layout={layout}
        onClose={() => setEditing(false)}
        onSaved={(l) => setDays(l.days)}
      />
    </>
  );
}

// ───────────── Cards ─────────────

const CARD_STYLE: Record<CardKey, { icon: LucideIcon; to: string }> = {
  sales: { icon: Banknote, to: '/orders' },
  purchases: { icon: ClipboardList, to: '/purchases' },
  collected: { icon: HandCoins, to: '/orders' },
  receivable: { icon: Receipt, to: '/reports?r=dues' },
  stock: { icon: Boxes, to: '/inventory' },
  payable: { icon: Truck, to: '/purchases' },
  orders: { icon: ShoppingBag, to: '/orders' },
  average: { icon: Gauge, to: '/reports?r=categories' },
  outOfStock: { icon: PackageX, to: '/inventory' },
};

function cardFigures(
  k: CardKey,
  d: Dashboard,
): { value: string; full?: string; hint: string; before?: [number, number] } {
  const money = (n: number) => ({ value: compactInr(n), full: formatInr(n) });
  const { sales, previous: p } = d;
  switch (k) {
    case 'sales':
      return { ...money(sales.total), hint: plural(sales.orders, 'order'), before: [sales.total, p.sales] };
    case 'purchases':
      return {
        ...money(d.purchases.total),
        hint: plural(d.purchases.count, 'bill'),
        before: [d.purchases.total, p.purchases],
      };
    case 'collected':
      return {
        ...money(sales.collected),
        hint: sales.total > 0 ? `${Math.round((sales.collected / sales.total) * 100)}% of sales` : 'No sales yet',
        before: [sales.collected, p.collected],
      };
    case 'receivable':
      return { ...money(d.receivable), hint: 'Customers owe, till date' };
    case 'stock':
      return { ...money(d.stock.value), hint: `${d.stock.pieces.toLocaleString('en-IN')} pcs at cost` };
    case 'payable':
      return { ...money(d.payable), hint: 'You owe, till date' };
    case 'orders':
      return {
        value: sales.orders.toLocaleString('en-IN'),
        hint: 'In this period',
        before: [sales.orders, p.orders],
      };
    case 'average':
      return {
        ...money(sales.orders ? sales.total / sales.orders : 0),
        hint: 'Per order',
        before: [sales.orders ? sales.total / sales.orders : 0, p.orders ? p.sales / p.orders : 0],
      };
    case 'outOfStock':
      return { value: d.stock.outOfStock.toLocaleString('en-IN'), hint: 'SKUs at zero' };
  }
}

function Change({ now, before, days }: { now: number; before: number; days: number }) {
  if (before <= 0) return null;
  const pct = Math.round(((now - before) / before) * 100);
  const Icon = pct >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      title={`Compared with the ${days} days before`}
      className="inline-flex items-center gap-0.5 rounded-full bg-ink-100 px-1.5 py-0.5 text-xs font-medium text-ink-700 tabular-nums"
    >
      <Icon className="size-3" />
      {Math.abs(pct) > 999 ? '999+' : Math.abs(pct)}%<span className="sr-only">{pct >= 0 ? ' up' : ' down'}</span>
    </span>
  );
}

function Stat({ k, d, days, wide }: { k: CardKey; d?: Dashboard; days: number; wide: boolean }) {
  const { icon: Icon, to } = CARD_STYLE[k];
  const f = d && cardFigures(k, d);
  return (
    <Link
      to={to}
      className={cx(
        'group rounded-2xl border border-ink-200/70 bg-white p-4 shadow-[0_10px_30px_-12px_rgb(28_24_20/0.25)] transition hover:-translate-y-0.5 hover:border-gold-300 sm:p-5',
        wide && 'col-span-2 lg:col-span-1',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-gold-100 to-gold-200 text-gold-800">
          <Icon className="size-5" />
        </span>
        {f?.before && <Change now={f.before[0]} before={f.before[1]} days={days} />}
      </div>
      <p className="mt-4 text-sm text-ink-500">{CARDS.find((c) => c.key === k)?.label}</p>
      {f ? (
        <>
          <p className="mt-0.5 font-display text-[1.75rem] leading-tight text-ink-950" title={f.full}>
            {f.value}
          </p>
          <p className="mt-1 text-xs text-ink-500">{f.hint}</p>
        </>
      ) : (
        <Skeleton className="mt-2 h-12 w-28" />
      )}
    </Link>
  );
}

// ───────────── Panels ─────────────

function Panel({ k, d }: { k: PanelKey; d?: Dashboard }) {
  const title = PANELS.find((p) => p.key === k)?.label ?? '';
  switch (k) {
    case 'trend':
      return <TrendPanel title={title} d={d} />;
    case 'brands':
      return <BrandsPanel title={title} d={d} />;
    case 'recent':
      return <RecentPanel title={title} />;
    case 'dues':
      return <DuesPanel title={title} />;
    case 'sellers':
      return <SellersPanel title={title} d={d} />;
    case 'low':
      return <LowPanel title={title} d={d} />;
  }
}

function MoreLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap text-gold-600 hover:text-gold-700"
    >
      {children} <ArrowUpRight className="size-4" />
    </Link>
  );
}

function TrendPanel({ title, d }: { title: string; d?: Dashboard }) {
  const axis = { tickLine: false, axisLine: false, tick: { fill: '#6f655b', fontSize: 11 } };
  return (
    <Card
      title={title}
      action={
        <div className="flex gap-4 text-xs text-ink-500">
          {[
            ['Sales', SALES],
            ['Purchases', PURCHASES],
          ].map(([label, color]) => (
            <span key={label} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: color }} /> {label}
            </span>
          ))}
        </div>
      }
    >
      <div className="h-64 sm:h-72">
        {!d ? (
          <Skeleton className="size-full" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={d.salesByDay} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="sales-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={SALES} stopOpacity={0.25} />
                  <stop offset="100%" stopColor={SALES} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#f0ebe4" />
              <XAxis
                dataKey="date"
                {...axis}
                tickFormatter={(v: string) =>
                  new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                }
                minTickGap={28}
              />
              <YAxis {...axis} tickFormatter={(v: number) => compactInr(v)} width={56} />
              <Tooltip
                cursor={{ stroke: '#c4bbb1' }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0].payload as Dashboard['salesByDay'][number];
                  return (
                    <div className="rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs shadow-pop">
                      <p className="text-ink-500">
                        {formatDate(p.date)} · {plural(p.orders, 'order')}
                      </p>
                      {[['Sales', p.total, SALES] as const, ['Purchases', p.purchases, PURCHASES] as const].map(
                        ([label, value, color]) => (
                          <p key={label} className="mt-1 flex items-center gap-2 text-sm text-ink-950">
                            <span className="size-2 rounded-full" style={{ background: color }} />
                            <span className="flex-1">{label}</span>
                            <span className="ml-3 font-semibold tabular-nums">{formatInr(value)}</span>
                          </p>
                        ),
                      )}
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="total"
                stroke={SALES}
                strokeWidth={2}
                fill="url(#sales-fill)"
                isAnimationActive={false}
                activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
              />
              <Line
                type="monotone"
                dataKey="purchases"
                stroke={PURCHASES}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
                activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}

function BrandsPanel({ title, d }: { title: string; d?: Dashboard }) {
  const { storefronts } = useSession();
  const color = (id: string | null) => storefronts.find((s) => s.id === id)?.theme.colors?.primary ?? '#958a7f';
  const rows = d?.salesByStorefront ?? [];
  const max = Math.max(1, ...rows.map((s) => s.total));
  const total = Math.max(1, d?.sales.total ?? 1);
  return (
    <Card title={title}>
      {!d ? (
        <Skeleton className="h-48 w-full" />
      ) : rows.length ? (
        <ul className="space-y-5">
          {rows.map((s) => (
            <li key={s.storefrontId ?? 'direct'}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-medium">{s.name}</span>
                <span className="font-medium tabular-nums">{formatInr(s.total)}</span>
              </div>
              <div className="mt-1.5 h-2.5 rounded-r-full bg-ink-100">
                <div
                  className="h-full min-w-1 rounded-r-full"
                  style={{ width: `${(s.total / max) * 100}%`, background: color(s.storefrontId) }}
                />
              </div>
              <p className="mt-1 text-xs text-ink-500">
                {Math.round((s.total / total) * 100)}% of sales · {plural(s.orders, 'order')}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No sales yet">Sales per brand show here once orders come in.</EmptyState>
      )}
    </Card>
  );
}

function RecentPanel({ title }: { title: string }) {
  const { scope } = useSession();
  const recent = useQuery({ queryKey: ['sales', scope, 'recent'], queryFn: () => api.sales.list({ pageSize: 6 }) });
  return (
    <Card title={title} action={<MoreLink to="/orders">View all</MoreLink>}>
      {recent.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : recent.data?.items.length ? (
        <ul className="-my-3 divide-y divide-ink-100">
          {recent.data.items.map((s) => (
            <li key={s.id}>
              <Link to={`/orders?open=${s.id}`} className="group flex items-center gap-3 py-3">
                <BrandDot color={s.storefront?.theme?.colors?.primary} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium group-hover:text-gold-700">
                    {s.customer?.name ?? 'Walk-in customer'}{' '}
                    <span className="font-normal text-ink-400">· {s.number}</span>
                  </p>
                  <p className="truncate text-xs text-ink-500">
                    {s.storefront?.name ?? titleCase(s.source)} · {formatDate(s.saleDate)}
                  </p>
                </div>
                <div className="hidden sm:block">
                  <Badge tone={statusTone(s.status)}>{titleCase(s.status)}</Badge>
                </div>
                <div className="w-28 text-right">
                  <p className="text-sm font-medium tabular-nums">{formatInr(s.total)}</p>
                  <Badge tone={paymentTone(s.paymentStatus)} className="mt-0.5">
                    {titleCase(s.paymentStatus)}
                  </Badge>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={<ShoppingBag className="size-5" />} title="No orders yet" />
      )}
    </Card>
  );
}

function DuesPanel({ title }: { title: string }) {
  const { scope } = useSession();
  const dues = useQuery({
    queryKey: ['report', 'dues', scope, 'customers', 0, ''],
    queryFn: () => api.reports.dues('customers', { minDays: 0 }),
  });
  return (
    <Card title={title} action={<MoreLink to="/reports?r=dues">Dues report</MoreLink>}>
      {dues.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : dues.data?.items.length ? (
        <ul className="space-y-4">
          {dues.data.items.slice(0, 6).map((p) => (
            <li key={p.id ?? 'none'} className="flex items-center gap-3 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{p.name}</p>
                <p className="text-xs text-ink-500">
                  {plural(p.bills.length, 'bill')} · {p.oldestDays === 0 ? 'from today' : `oldest ${p.oldestDays} days`}
                </p>
              </div>
              <span className="font-medium tabular-nums">{formatInr(p.due)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={<HandCoins className="size-5" />} title="Nothing is due" />
      )}
    </Card>
  );
}

function SellersPanel({ title, d }: { title: string; d?: Dashboard }) {
  return (
    <Card title={title}>
      {!d ? (
        <Skeleton className="h-40 w-full" />
      ) : d.topProducts.length ? (
        <ol className="space-y-3.5">
          {d.topProducts.map((p, i) => (
            <li key={p.sku} className="flex items-center gap-3 text-sm">
              <span
                className={cx(
                  'flex size-7 items-center justify-center rounded-full text-xs font-semibold',
                  i === 0 ? 'bg-gold-200 text-gold-900' : 'bg-ink-100 text-ink-700',
                )}
              >
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{p.name}</p>
                <p className="text-xs text-ink-500">
                  {p.sku} · {p.quantity.toLocaleString('en-IN')} pcs
                </p>
              </div>
              <span className="font-medium tabular-nums">{compactInr(p.revenue)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-ink-500">No sales in this period.</p>
      )}
    </Card>
  );
}

function LowPanel({ title, d }: { title: string; d?: Dashboard }) {
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-amber-500" /> {title}
        </span>
      }
      action={<MoreLink to="/inventory">Inventory</MoreLink>}
    >
      {!d ? (
        <Skeleton className="h-40 w-full" />
      ) : d.lowStock.length ? (
        <ul className="space-y-3">
          {d.lowStock.slice(0, 5).map((v) => (
            <li key={v.sku} className="flex items-center gap-3 text-sm">
              <Thumb url={v.imageUrl} className="size-9" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{v.name}</p>
                <p className="text-xs text-ink-500">{v.sku}</p>
              </div>
              <Badge tone="warn">{v.quantity} left</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-ink-500">Nothing is down to 5 pieces or fewer.</p>
      )}
    </Card>
  );
}
