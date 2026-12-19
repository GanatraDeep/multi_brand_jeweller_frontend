import { formatInr } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  Boxes,
  ClipboardList,
  HandCoins,
  Receipt,
  ShoppingBag,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Badge, BrandDot, Card, EmptyState, PageHeader, Segmented, Skeleton, Thumb } from '../components/ui';
import { api } from '../lib/api';
import { compactInr, formatDate, paymentTone, statusTone, titleCase } from '../lib/format';
import { useSession } from '../lib/session';

const GOLD = '#b08a45';

function Stat({
  label,
  value,
  hint,
  icon,
  loading,
}: {
  label: string;
  value: string;
  hint?: ReactNode;
  icon: ReactNode;
  loading: boolean;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">{label}</p>
        <span className="flex size-8 items-center justify-center rounded-lg bg-gold-50 text-gold-600">{icon}</span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-8 w-32" />
      ) : (
        <p className="mt-2 font-display text-[1.75rem] leading-tight text-ink-950">{value}</p>
      )}
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export function DashboardPage() {
  const { me, scope, scopedCompany, storefronts } = useSession();
  const [days, setDays] = useState(30);
  const dash = useQuery({ queryKey: ['dashboard', scope, days], queryFn: () => api.dashboard.get(days) });
  const recent = useQuery({ queryKey: ['sales', scope, 'recent'], queryFn: () => api.sales.list({ pageSize: 6 }) });
  const d = dash.data;
  const loading = dash.isPending;
  const brandColor = (id: string | null) => storefronts.find((s) => s.id === id)?.theme.colors?.primary;
  const maxBrand = Math.max(1, ...(d?.salesByStorefront.map((s) => s.total) ?? [1]));

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${me.name.split(' ')[0]}`}
        subtitle={
          scopedCompany ? `${scopedCompany.name} · last ${days} days` : `All brands, consolidated · last ${days} days`
        }
        actions={
          <Segmented
            value={days}
            onChange={setDays}
            options={[
              { value: 7, label: '7D' },
              { value: 30, label: '30D' },
              { value: 90, label: '90D' },
            ]}
          />
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <Stat
          loading={loading}
          label="Revenue"
          value={compactInr(d?.sales.total ?? 0)}
          hint={`${d?.sales.orders ?? 0} order${d?.sales.orders === 1 ? '' : 's'}`}
          icon={<Banknote className="size-4" />}
        />
        <Stat
          loading={loading}
          label="Collected"
          value={compactInr(d?.sales.collected ?? 0)}
          hint={d && d.sales.total > 0 ? `${Math.round((d.sales.collected / d.sales.total) * 100)}% of revenue` : '—'}
          icon={<HandCoins className="size-4" />}
        />
        <Stat
          loading={loading}
          label="To collect"
          value={compactInr(d?.receivable ?? 0)}
          hint="All open credit"
          icon={<Receipt className="size-4" />}
        />
        <Stat
          loading={loading}
          label="Purchases"
          value={compactInr(d?.purchases.total ?? 0)}
          hint={`${d?.purchases.count ?? 0} bills`}
          icon={<ClipboardList className="size-4" />}
        />
        <Stat
          loading={loading}
          label="To pay"
          value={compactInr(d?.payable ?? 0)}
          hint="Supplier dues"
          icon={<ShoppingBag className="size-4" />}
        />
        <Stat
          loading={loading}
          label="Stock value"
          value={compactInr(d?.stock.value ?? 0)}
          hint={`${(d?.stock.pieces ?? 0).toLocaleString('en-IN')} pcs · ${d?.stock.outOfStock ?? 0} out of stock`}
          icon={<Boxes className="size-4" />}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card
          className="lg:col-span-2"
          title="Revenue per day"
          action={<span className="text-xs text-ink-400">Excludes cancelled orders</span>}
        >
          <div className="h-64 sm:h-72">
            {loading ? (
              <Skeleton className="size-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={d?.salesByDay} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={GOLD} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={GOLD} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#f0ebe4" />
                  <XAxis
                    dataKey="date"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#958a7f', fontSize: 11 }}
                    tickFormatter={(v: string) =>
                      new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                    }
                    minTickGap={24}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#958a7f', fontSize: 11 }}
                    tickFormatter={(v: number) => compactInr(v)}
                    width={56}
                  />
                  <Tooltip
                    cursor={{ stroke: '#c4bbb1', strokeDasharray: '3 3' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const p = payload[0].payload as { date: string; total: number; orders: number };
                      return (
                        <div className="rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs shadow-pop">
                          <p className="text-ink-500">{formatDate(p.date)}</p>
                          <p className="mt-0.5 text-sm font-semibold text-ink-950">{formatInr(p.total)}</p>
                          <p className="text-ink-500">
                            {p.orders} {p.orders === 1 ? 'order' : 'orders'}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke={GOLD}
                    strokeWidth={2}
                    fill="url(#rev)"
                    activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card title="Revenue by brand">
          {loading ? (
            <Skeleton className="h-48 w-full" />
          ) : d?.salesByStorefront.length ? (
            <ul className="space-y-4">
              {d.salesByStorefront.map((s) => (
                <li key={s.storefrontId ?? 'direct'}>
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 truncate">
                      <BrandDot color={brandColor(s.storefrontId)} />
                      {s.name}
                    </span>
                    <span className="font-medium tabular-nums">{formatInr(s.total)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-ink-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-500"
                      style={{ width: `${(s.total / maxBrand) * 100}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-ink-400">
                    {s.orders} {s.orders === 1 ? 'order' : 'orders'}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No sales yet">Revenue per brand shows here once orders come in.</EmptyState>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card
          className="lg:col-span-2"
          title="Recent orders"
          action={
            <Link
              to="/orders"
              className="inline-flex items-center gap-1 text-sm font-medium text-gold-600 hover:text-gold-700"
            >
              View all <ArrowUpRight className="size-4" />
            </Link>
          }
        >
          {recent.data?.items.length ? (
            <ul className="divide-y divide-ink-100">
              {recent.data.items.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-3">
                  <BrandDot color={s.storefront?.theme?.colors?.primary} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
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
                  <div className="text-right">
                    <p className="text-sm font-medium tabular-nums">{formatInr(s.total)}</p>
                    <Badge tone={paymentTone(s.paymentStatus)} className="mt-0.5">
                      {titleCase(s.paymentStatus)}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<ShoppingBag className="size-5" />} title="No orders yet" />
          )}
        </Card>

        <div className="grid gap-4">
          <Card title="Best sellers">
            {d?.topProducts.length ? (
              <ol className="space-y-3">
                {d.topProducts.map((p, i) => (
                  <li key={p.sku} className="flex items-center gap-3 text-sm">
                    <span className="flex size-6 items-center justify-center rounded-full bg-ink-100 text-xs font-semibold text-ink-600">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{p.name}</p>
                      <p className="text-xs text-ink-400">
                        {p.sku} · {p.quantity} pcs
                      </p>
                    </div>
                    <span className="tabular-nums">{compactInr(p.revenue)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-ink-400">No sales in this period.</p>
            )}
          </Card>
          <Card
            title={
              <span className="flex items-center gap-2">
                <AlertTriangle className="size-4 text-amber-500" /> Running low
              </span>
            }
          >
            {d?.lowStock.length ? (
              <ul className="space-y-3">
                {d.lowStock.map((v) => (
                  <li key={v.sku} className="flex items-center gap-3 text-sm">
                    <Thumb url={v.imageUrl} className="size-9" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{v.name}</p>
                      <p className="text-xs text-ink-400">{v.sku}</p>
                    </div>
                    <Badge tone="warn">{v.quantity} left</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-400">Nothing below 5 pieces.</p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
