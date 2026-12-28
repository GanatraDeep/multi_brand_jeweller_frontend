import { formatInr, type MethodTotals } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Download, PackageX, Search } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Dues, DuesFilters, type DuesQuery } from '../components/DuesReport';
import { saveBlob } from '../components/SheetImport';
import { Badge, Card, cx, EmptyState, ErrorText, PageHeader, Skeleton, Spinner, Thumb } from '../components/ui';
import { api } from '../lib/api';
import { formatDate, titleCase } from '../lib/format';
import { useSession } from '../lib/session';

const TABS = [
  { key: 'daily', label: 'Daily closing' },
  { key: 'stock', label: 'Stock' },
  { key: 'non-moving', label: 'Non-moving' },
  { key: 'categories', label: 'Categories' },
  { key: 'sku', label: 'SKU sales' },
  { key: 'staff', label: 'Team' },
  { key: 'dues', label: 'Dues' },
] as const;
type Tab = (typeof TABS)[number]['key'];

const ist = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const shift = (day: string, n: number) => ist(new Date(new Date(`${day}T12:00:00+05:30`).getTime() + n * 86400000));
const today = () => ist();
const PRESETS: { label: string; range: () => [string, string] }[] = [
  { label: 'Today', range: () => [today(), today()] },
  { label: '7 days', range: () => [shift(today(), -6), today()] },
  { label: '30 days', range: () => [shift(today(), -29), today()] },
  { label: 'This month', range: () => [`${today().slice(0, 7)}-01`, today()] },
  {
    label: 'This FY',
    range: () => {
      const [y, m] = today().split('-').map(Number);
      return [`${m >= 4 ? y : y - 1}-04-01`, today()];
    },
  },
];
const METHODS: (keyof MethodTotals)[] = ['CASH', 'UPI', 'BANK_TRANSFER', 'CARD', 'OTHER'];
const num = (n: number) => n.toLocaleString('en-IN');

export function ReportsPage() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.key === params.get('r'))?.key ?? 'daily') as Tab;
  const { scopedCompany } = useSession();
  const [from, setFrom] = useState(() => shift(today(), -29));
  const [to, setTo] = useState(today);
  const [date, setDate] = useState(today);
  const [exporting, setExporting] = useState(false);
  const [sku, setSku] = useState(params.get('sku') ?? '');

  const [dues, setDues] = useState<DuesQuery>({ side: 'customers', minDays: 0, search: '' });

  const query: Record<string, string | undefined> =
    tab === 'dues'
      ? { minDays: String(dues.minDays), search: dues.search || undefined }
      : tab === 'daily'
        ? { date }
        : { from, to, ...(tab === 'sku' ? { sku } : {}) };
  const exportExcel = async () => {
    setExporting(true);
    try {
      const name = tab === 'dues' ? `dues-${dues.side}` : tab;
      const period = tab === 'dues' ? today() : tab === 'daily' ? date : `${from}-to-${to}`;
      saveBlob(await api.reports.excel(tab === 'dues' ? `dues/${dues.side}` : tab, query), `${name}-${period}.xlsx`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle={`Closing figures, stock movement and what sells${scopedCompany ? ` · ${scopedCompany.name}` : ' · all brands'}.`}
        actions={
          <button
            type="button"
            className="btn-secondary"
            onClick={exportExcel}
            disabled={exporting || (tab === 'sku' && !sku)}
          >
            {exporting ? <Spinner /> : <Download className="size-4" />} Download Excel
          </button>
        }
      />
      <div className="mb-5 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="inline-flex gap-1 rounded-2xl border border-ink-200 bg-white p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setParams((p) => ({ ...Object.fromEntries(p), r: t.key }))}
              className={cx(
                'rounded-xl px-3.5 py-2 text-sm font-medium whitespace-nowrap transition',
                tab === t.key ? 'bg-ink-950 text-white shadow-sm' : 'text-ink-500 hover:text-ink-900',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <Card className="mb-5 p-4 sm:p-4">
        <div className="flex flex-wrap items-end gap-3">
          {tab === 'dues' ? (
            <DuesFilters value={dues} onChange={setDues} />
          ) : tab === 'daily' ? (
            <label className="block">
              <span className="label">Day</span>
              <input
                type="date"
                className="input"
                value={date}
                max={today()}
                onChange={(e) => setDate(e.target.value || today())}
              />
            </label>
          ) : (
            <>
              <label className="block">
                <span className="label">From</span>
                <input
                  type="date"
                  className="input"
                  value={from}
                  max={to}
                  onChange={(e) => e.target.value && setFrom(e.target.value)}
                />
              </label>
              <label className="block">
                <span className="label">To</span>
                <input
                  type="date"
                  className="input"
                  value={to}
                  min={from}
                  max={today()}
                  onChange={(e) => e.target.value && setTo(e.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-1.5 pb-1">
                {PRESETS.map((p) => {
                  const [f, t] = p.range();
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setFrom(f);
                        setTo(t);
                      }}
                      className={cx(
                        'rounded-full px-3 py-1.5 text-xs font-medium ring-1 transition',
                        from === f && to === t
                          ? 'bg-gold-50 text-gold-700 ring-gold-300'
                          : 'text-ink-500 ring-ink-200 hover:ring-ink-400',
                      )}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {tab === 'sku' && (
            <SkuSearch
              initial={sku}
              onSearch={(s) => {
                setSku(s);
                setParams((p) => ({ ...Object.fromEntries(p), sku: s }));
              }}
            />
          )}
        </div>
      </Card>

      {tab === 'daily' && <Daily date={date} />}
      {tab === 'stock' && <Stock from={from} to={to} />}
      {tab === 'non-moving' && <NonMoving from={from} to={to} />}
      {tab === 'categories' && <Categories from={from} to={to} />}
      {tab === 'sku' && <SkuSales sku={sku} from={from} to={to} />}
      {tab === 'staff' && <Staff from={from} to={to} />}
      {tab === 'dues' && <Dues query={dues} />}
    </>
  );
}

function SkuSearch({ initial, onSearch }: { initial: string; onSearch: (s: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <form
      className="flex flex-1 items-end gap-2 sm:max-w-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onSearch(value.trim().toUpperCase());
      }}
    >
      <label className="block flex-1">
        <span className="label">Product or SKU</span>
        <span className="relative block">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
          <input
            className="input pl-9 font-mono uppercase"
            placeholder="RG001 or scan"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </span>
      </label>
      <button type="submit" className="btn-primary">
        Show
      </button>
    </form>
  );
}

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'warn' | 'good' | 'bad';
}) {
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">{label}</p>
      <p
        className={cx(
          'mt-2 font-display text-2xl tabular-nums',
          tone === 'warn' && 'text-amber-600',
          tone === 'good' && 'text-emerald-600',
          tone === 'bad' && 'text-red-600',
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-ink-400">{hint}</p>}
    </Card>
  );
}

function Loading({ error }: { error?: unknown }) {
  return error ? <ErrorText error={error} /> : <Skeleton className="h-72 w-full" />;
}

function Daily({ date }: { date: string }) {
  const { scope } = useSession();
  const q = useQuery({ queryKey: ['report', 'daily', scope, date], queryFn: () => api.reports.daily(date) });
  const r = q.data;
  if (!r) return <Loading error={q.error} />;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat
          label="Sales"
          value={formatInr(r.sales.total)}
          hint={`${r.sales.orders} orders · ${formatInr(r.sales.credit)} on credit`}
        />
        <Stat
          label="Purchases"
          value={formatInr(r.purchases.total)}
          hint={`${r.purchases.bills} bills · ${formatInr(r.purchases.credit)} on credit`}
        />
        <Stat
          label="Inventory"
          value={`${num(r.inventory.pieces)} pcs`}
          hint={`Worth ${formatInr(r.inventory.value)} at cost`}
        />
        <Stat
          label="Out of stock"
          value={r.inventory.outOfStock.length}
          hint="Active SKUs at zero"
          tone={r.inventory.outOfStock.length ? 'warn' : 'good'}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Money in and out">
          <div className="table-wrap">
            <table className="table min-w-0">
              <thead>
                <tr>
                  <th>Method</th>
                  <th className="text-right">From customers</th>
                  <th className="text-right">To suppliers</th>
                </tr>
              </thead>
              <tbody>
                {METHODS.map((m) => (
                  <tr key={m}>
                    <td>{titleCase(m)}</td>
                    <td className="text-right tabular-nums">{formatInr(r.sales.received[m])}</td>
                    <td className="text-right tabular-nums">{formatInr(r.purchases.paid[m])}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="font-medium">Total</td>
                  <td className="text-right font-medium tabular-nums">{formatInr(r.sales.receivedTotal)}</td>
                  <td className="text-right font-medium tabular-nums">{formatInr(r.purchases.paidTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-ivory p-4">
              <p className="text-xs text-ink-500">Cash in hand today</p>
              <p className={cx('mt-1 font-display text-xl tabular-nums', r.cashBank.cashNet < 0 && 'text-red-600')}>
                {formatInr(r.cashBank.cashNet)}
              </p>
              <p className="text-xs text-ink-400">
                {formatInr(r.cashBank.cashIn)} in · {formatInr(r.cashBank.cashOut)} out
              </p>
            </div>
            <div className="rounded-xl bg-ivory p-4">
              <p className="text-xs text-ink-500">Bank and online today</p>
              <p className={cx('mt-1 font-display text-xl tabular-nums', r.cashBank.onlineNet < 0 && 'text-red-600')}>
                {formatInr(r.cashBank.onlineNet)}
              </p>
              <p className="text-xs text-ink-400">
                {formatInr(r.cashBank.onlineIn)} in · {formatInr(r.cashBank.onlineOut)} out
              </p>
            </div>
          </div>
        </Card>
        <Card title="Outstanding">
          <div className="grid grid-cols-2 gap-3">
            {[
              ['Customers owe (this FY)', r.outstanding.receivableThisYear],
              ['Customers owe (till date)', r.outstanding.receivableTillDate],
              ['We owe suppliers (this FY)', r.outstanding.payableThisYear],
              ['We owe suppliers (till date)', r.outstanding.payableTillDate],
            ].map(([label, v]) => (
              <div key={label as string} className="rounded-xl bg-ivory p-4">
                <p className="text-xs text-ink-500">{label}</p>
                <p className={cx('mt-1 font-display text-xl tabular-nums', Number(v) > 0 && 'text-amber-600')}>
                  {formatInr(Number(v))}
                </p>
              </div>
            ))}
          </div>
          {r.companies.length > 1 && (
            <div className="table-wrap mt-4">
              <table className="table min-w-0">
                <thead>
                  <tr>
                    <th>Company</th>
                    <th className="text-right">Sales</th>
                    <th className="text-right">Collected</th>
                    <th className="text-right">Owed</th>
                  </tr>
                </thead>
                <tbody>
                  {r.companies.map((c) => (
                    <tr key={c.id}>
                      <td className="font-medium">
                        {c.name}{' '}
                        <span className="text-xs whitespace-nowrap text-ink-400">
                          · {c.orders} {c.orders === 1 ? 'order' : 'orders'}
                        </span>
                      </td>
                      <td className="text-right tabular-nums">{formatInr(c.sales)}</td>
                      <td className="text-right tabular-nums">{formatInr(c.collected)}</td>
                      <td className="text-right tabular-nums text-amber-600">{formatInr(c.receivable)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {r.inventory.outOfStock.length > 0 && (
        <Card title={`Out of stock (${r.inventory.outOfStock.length})`}>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {r.inventory.outOfStock.map((o) => (
              <div key={o.sku} className="flex items-center gap-3 rounded-xl bg-ivory p-2.5">
                <Thumb url={o.imageUrl} className="size-10" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{o.name}</p>
                  <p className="font-mono text-xs text-ink-400">
                    {o.sku} · {o.category}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function Stock({ from, to }: { from: string; to: string }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'LOW' | 'OUT'>('all');
  const q = useQuery({
    queryKey: ['report', 'stock', from, to, search],
    queryFn: () => api.reports.stock({ from, to, search: search || undefined }),
  });
  const r = q.data;
  const items = (r?.items ?? []).filter((i) => filter === 'all' || i.status === filter);
  return (
    <div className="space-y-5">
      {r && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat label="Opening" value={`${num(r.totals.opening)} pcs`} hint={formatDate(r.from)} />
          <Stat label="Came in" value={`+${num(r.totals.inward)}`} tone="good" hint="Purchases, returns, adjustments" />
          <Stat label="Went out" value={`−${num(r.totals.outward)}`} hint="Sales and adjustments" />
          <Stat
            label="Closing"
            value={`${num(r.totals.closing)} pcs`}
            hint={`${formatInr(r.totals.closingValue)} at cost · ${formatDate(r.to)}`}
          />
        </div>
      )}
      <Card className="p-0 sm:p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
          <div className="relative sm:w-72">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
            <input
              className="input pl-9"
              placeholder="SKU or product"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ml-auto flex gap-1.5">
            {(['all', 'LOW', 'OUT'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={cx(
                  'rounded-full px-3 py-1.5 text-xs font-medium ring-1',
                  filter === f ? 'bg-ink-950 text-white ring-ink-950' : 'text-ink-500 ring-ink-200',
                )}
              >
                {f === 'all' ? 'All' : f === 'LOW' ? 'Low (≤5)' : 'Out of stock'}
              </button>
            ))}
          </div>
        </div>
        {!r ? (
          <div className="p-5">
            <Loading error={q.error} />
          </div>
        ) : (
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="text-right">Opening</th>
                  <th className="text-right">In</th>
                  <th className="text-right">Out</th>
                  <th className="text-right">Closing</th>
                  <th className="text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.sku}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Thumb url={i.imageUrl} className="size-9" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{i.name}</p>
                          <p className="font-mono text-xs text-ink-400">
                            {i.sku} · {i.category}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="text-right tabular-nums text-ink-500">{i.opening}</td>
                    <td className="text-right tabular-nums text-emerald-600">{i.inward ? `+${i.inward}` : '—'}</td>
                    <td className="text-right tabular-nums">{i.outward ? `−${i.outward}` : '—'}</td>
                    <td className="text-right">
                      <Badge tone={i.status === 'OUT' ? 'bad' : i.status === 'LOW' ? 'warn' : 'neutral'}>
                        {i.closing}
                      </Badge>
                    </td>
                    <td className="text-right tabular-nums">{formatInr(i.closingValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function NonMoving({ from, to }: { from: string; to: string }) {
  const { scope } = useSession();
  const q = useQuery({
    queryKey: ['report', 'non-moving', scope, from, to],
    queryFn: () => api.reports.nonMoving({ from, to }),
  });
  const r = q.data;
  if (!r) return <Loading error={q.error} />;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-4">
        <Stat
          label="Not sold"
          value={`${r.totals.skus} SKUs`}
          hint={`${formatDate(r.from)} – ${formatDate(r.to)}`}
          tone={r.totals.skus ? 'warn' : 'good'}
        />
        <Stat label="Pieces" value={num(r.totals.pieces)} hint="Sitting in stock" />
        <Stat label="Money blocked" value={formatInr(r.totals.value)} hint="At cost price" />
      </div>
      <Card className="p-0 sm:p-0">
        {!r.items.length ? (
          <EmptyState icon={<PackageX className="size-5" />} title="Everything in stock sold at least once">
            Pick a longer range to look further back.
          </EmptyState>
        ) : (
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="text-right">In stock</th>
                  <th className="text-right">Value</th>
                  <th>Last sold</th>
                  <th>Added</th>
                </tr>
              </thead>
              <tbody>
                {r.items.map((i) => (
                  <tr key={i.sku}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Thumb url={i.imageUrl} className="size-9" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{i.name}</p>
                          <p className="font-mono text-xs text-ink-400">
                            {i.sku} · {i.category}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="text-right tabular-nums">{i.quantity}</td>
                    <td className="text-right tabular-nums">{formatInr(i.value)}</td>
                    <td>{i.lastSold ? formatDate(i.lastSold) : <Badge tone="warn">Never</Badge>}</td>
                    <td className="text-ink-500">{formatDate(i.addedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

function Categories({ from, to }: { from: string; to: string }) {
  const { scope } = useSession();
  const q = useQuery({
    queryKey: ['report', 'categories', scope, from, to],
    queryFn: () => api.reports.categories({ from, to }),
  });
  const r = q.data;
  if (!r) return <Loading error={q.error} />;
  const max = Math.max(1, ...r.items.map((i) => Math.max(i.salesValue, i.purchaseValue)));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Sold" value={formatInr(r.totals.salesValue)} hint={`${num(r.totals.salesQty)} pieces`} />
        <Stat label="Bought" value={formatInr(r.totals.purchaseValue)} hint={`${num(r.totals.purchaseQty)} pieces`} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {r.items.map((c) => (
          <Card key={c.id}>
            <div className="flex items-center gap-3">
              <Thumb url={c.imageUrl} className="size-11" />
              <div className="flex-1">
                <p className="font-medium">{c.name}</p>
                <p className="text-xs text-ink-400">
                  {c.skuPrefix} · {c.orders} orders
                </p>
              </div>
            </div>
            <div className="mt-4 space-y-2.5">
              <Bar label="Sold" value={c.salesValue} qty={c.salesQty} max={max} className="bg-gold-500" />
              <Bar label="Bought" value={c.purchaseValue} qty={c.purchaseQty} max={max} className="bg-ink-400" />
            </div>
            {c.topSkus.length > 0 && (
              <ul className="mt-4 divide-y divide-ink-100 rounded-xl ring-1 ring-ink-100">
                {c.topSkus.map((t) => (
                  <li key={t.sku} className="flex items-center gap-3 px-3 py-2 text-sm">
                    <Link
                      to={`/reports?r=sku&sku=${encodeURIComponent(t.sku)}`}
                      className="font-mono text-xs text-gold-700 hover:underline"
                    >
                      {t.sku}
                    </Link>
                    <span className="min-w-0 flex-1 truncate">{t.name}</span>
                    <span className="text-xs text-ink-500 tabular-nums">{t.quantity} pcs</span>
                    <span className="w-24 text-right tabular-nums">{formatInr(t.revenue)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

function Bar({
  label,
  value,
  qty,
  max,
  className,
}: {
  label: string;
  value: number;
  qty: number;
  max: number;
  className: string;
}) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-14 text-xs text-ink-500">{label}</span>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink-100">
        <div className={cx('h-full rounded-full', className)} style={{ width: `${(value / max) * 100}%` }} />
      </div>
      <span className="w-28 text-right tabular-nums">
        {formatInr(value)} <span className="text-xs text-ink-400">· {qty}</span>
      </span>
    </div>
  );
}

function SkuSales({ sku, from, to }: { sku: string; from: string; to: string }) {
  const { scope } = useSession();
  const q = useQuery({
    queryKey: ['report', 'sku', scope, sku, from, to],
    queryFn: () => api.reports.sku({ sku, from, to }),
    enabled: !!sku,
    retry: false,
  });
  if (!sku)
    return (
      <Card>
        <EmptyState icon={<Search className="size-5" />} title="Pick a product or SKU">
          Type or scan a SKU above to see how many times it sold in the range.
        </EmptyState>
      </Card>
    );
  const r = q.data;
  if (!r)
    return q.error ? (
      <Card>
        <EmptyState
          icon={<AlertTriangle className="size-5" />}
          title={q.error instanceof Error ? q.error.message : 'Not found'}
        />
      </Card>
    ) : (
      <Loading />
    );
  const peak = Math.max(1, ...r.byDay.map((d) => d.quantity));
  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <Thumb url={r.product.imageUrl} className="size-16" />
          <div className="flex-1">
            <Link to={`/products/${r.product.id}`} className="font-display text-xl hover:text-gold-700">
              {r.product.name}
            </Link>
            <p className="font-mono text-xs text-ink-400">{r.skus.join(', ')}</p>
          </div>
          <div className="grid grid-cols-3 gap-6 text-center">
            <div>
              <p className="font-display text-3xl tabular-nums">{r.timesSold}</p>
              <p className="text-xs text-ink-500">times sold</p>
            </div>
            <div>
              <p className="font-display text-3xl tabular-nums">{r.pieces}</p>
              <p className="text-xs text-ink-500">pieces</p>
            </div>
            <div>
              <p className="font-display text-3xl tabular-nums">{formatInr(r.revenue)}</p>
              <p className="text-xs text-ink-500">revenue · {r.inStock} in stock</p>
            </div>
          </div>
        </div>
        {r.byDay.length > 0 && (
          <div className="mt-5 flex h-24 items-end gap-1" role="img" aria-label="Pieces sold per day">
            {r.byDay.map((d) => (
              <div key={d.date} className="group relative flex-1">
                <div
                  className="mx-auto max-w-6 rounded-t-md bg-gold-400 transition group-hover:bg-gold-600"
                  style={{ height: `${(d.quantity / peak) * 88 + 4}px` }}
                />
                <span className="pointer-events-none absolute -top-7 left-1/2 hidden -translate-x-1/2 rounded-md bg-ink-950 px-2 py-0.5 text-[10px] whitespace-nowrap text-white group-hover:block">
                  {formatDate(d.date)} · {d.quantity} pcs
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
      <div className="grid gap-5 lg:grid-cols-[1fr_2fr]">
        <Card title="By storefront">
          {r.byStorefront.length ? (
            <ul className="space-y-2">
              {r.byStorefront.map((b) => (
                <li key={b.name} className="flex items-center justify-between rounded-xl bg-ivory px-3 py-2 text-sm">
                  <span>{b.name}</span>
                  <span className="tabular-nums">
                    {b.orders}× · {formatInr(b.revenue)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-400">No sales in this range.</p>
          )}
        </Card>
        <Card title="Orders" className="p-0 sm:p-0">
          <div className="table-wrap px-2 pb-2">
            <table className="table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Date</th>
                  <th>Where</th>
                  <th className="text-right">Pcs</th>
                  <th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {r.orders.map((o) => (
                  <tr key={`${o.id}-${o.sku}`}>
                    <td className="font-medium">{o.number}</td>
                    <td className="text-ink-500">{formatDate(o.saleDate)}</td>
                    <td className="text-ink-500">
                      {!o.storefront
                        ? `${o.company} · Direct`
                        : o.storefront === o.company
                          ? o.company
                          : `${o.company} · ${o.storefront}`}
                    </td>
                    <td className="text-right tabular-nums">{o.quantity}</td>
                    <td className="text-right tabular-nums">{formatInr(o.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

const STEPS = ['CREATED', 'PROCESSING', 'VERIFIED', 'PACKED', 'SHIPPED', 'DELIVERED', 'COMPLETED'];

function Staff({ from, to }: { from: string; to: string }) {
  const { scope } = useSession();
  const q = useQuery({
    queryKey: ['report', 'staff', scope, from, to],
    queryFn: () => api.reports.staff({ from, to }),
  });
  const r = q.data;
  if (!r) return <Loading error={q.error} />;
  return (
    <Card className="p-0 sm:p-0">
      {!r.items.length ? (
        <EmptyState title="No order activity in this range" />
      ) : (
        <div className="table-wrap px-2 pb-2">
          <table className="table">
            <thead>
              <tr>
                <th>Person</th>
                <th className="text-right">Orders sold</th>
                <th className="text-right">Sales value</th>
                {STEPS.map((s) => (
                  <th key={s} className="text-right">
                    {titleCase(s)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.items.map((p) => (
                <tr key={p.id}>
                  <td className="font-medium">{p.name}</td>
                  <td className="text-right tabular-nums">{p.sold}</td>
                  <td className="text-right font-medium tabular-nums">{formatInr(p.soldValue)}</td>
                  {STEPS.map((s) => (
                    <td key={s} className="text-right tabular-nums text-ink-500">
                      {p.steps[s] ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="border-t border-ink-100 px-4 py-3 text-xs text-ink-400">
        Orders sold count the sales person on the order, or whoever created it. Step columns count who moved orders to
        each stage.
      </p>
    </Card>
  );
}
