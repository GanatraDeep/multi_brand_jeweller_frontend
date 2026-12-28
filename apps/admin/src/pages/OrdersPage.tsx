import { formatInr, type PaymentInput, type SaleDetail, type SaleStatus, type SourceGroup } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Truck,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { CataloguePanel } from '../components/CataloguePanel';
import { Pager } from '../components/ListControls';
import { addressLines } from '../components/orders/AddressForm';
import { NewOrderDrawer } from '../components/orders/NewOrderDrawer';
import { ShipmentForm } from '../components/orders/ShipmentForm';
import { SourceSummary } from '../components/orders/SourceSummary';
import { PaymentHistory, RecordPayment } from '../components/RecordPayment';
import { saveBlob } from '../components/SheetImport';
import {
  Badge,
  BrandDot,
  Card,
  cx,
  Drawer,
  EmptyState,
  ErrorText,
  Field,
  PageHeader,
  Segmented,
  Skeleton,
  Spinner,
} from '../components/ui';
import { ALL, api } from '../lib/api';
import {
  formatDate,
  formatDateTime,
  nextStep,
  ORDER_STEPS,
  paymentTone,
  SOURCES,
  sourceGroup,
  sourceLabel,
  STEP_ACTION,
  statusTone,
  titleCase,
} from '../lib/format';
import { canAccount } from '../lib/people';
import { useSession } from '../lib/session';
import { useUrlPage } from '../lib/views';

const PAGE_SIZE = 50;

const FILTERS: { value: SaleStatus | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'CREATED', label: 'New' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'PACKED', label: 'Packed' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export function OrdersPage() {
  const { scope, scopedCompany, storefronts } = useSession();
  const [view, setView] = useState<'orders' | 'sources'>('orders');
  const [storefrontId, setStorefrontId] = useState('');
  const [source, setSource] = useState<SourceGroup | ''>('');
  const [cod, setCod] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [total, setTotal] = useState<number>();
  const { page, pages, setPage } = useUrlPage(total, PAGE_SIZE);
  const [status, setStatus] = useState<SaleStatus | ''>('');
  const [search, setSearch] = useState('');
  // Reports link straight to one bill with ?open=<id>.
  const [openId, setOpenId] = useState(() => new URLSearchParams(window.location.search).get('open'));
  const [creating, setCreating] = useState(false);
  const sales = useQuery({
    queryKey: ['sales', scope, status, search, storefrontId, source, cod, from, to, page],
    queryFn: () =>
      api.sales.list({
        status: status || undefined,
        search: search || undefined,
        storefrontId: storefrontId || undefined,
        source: source || undefined,
        cod: cod || undefined,
        from: from || undefined,
        to: to || undefined,
        page,
        pageSize: PAGE_SIZE,
      }),
    placeholderData: (prev) => prev,
    enabled: view === 'orders',
  });
  useEffect(() => {
    if (sales.data) setTotal(sales.data.total);
  }, [sales.data]);
  /** Every filter goes back to the first page. */
  const filter =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setPage(1);
    };
  const brands = scopedCompany ? storefronts.filter((s) => s.companyId === scopedCompany.id) : storefronts;

  return (
    <>
      <PageHeader
        title="Orders"
        subtitle={scopedCompany ? scopedCompany.name : 'Every brand, every channel'}
        actions={
          <button type="button" className="btn-gold" onClick={() => setCreating(true)}>
            <Plus className="size-4" /> New order
          </button>
        }
      />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: 'orders', label: 'All orders' },
            { value: 'sources', label: 'Best-selling sources' },
          ]}
        />
        {view === 'orders' && (
          <>
            <select
              className="input w-auto"
              aria-label="Brand"
              value={storefrontId}
              onChange={(e) => filter(setStorefrontId)(e.target.value)}
            >
              <option value="">All brands</option>
              {brands.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              className="input w-auto"
              aria-label="Source"
              value={source}
              onChange={(e) => filter(setSource)(e.target.value as SourceGroup | '')}
            >
              <option value="">All sources</option>
              {SOURCES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <label className="flex h-10 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="size-4 accent-gold-500"
                checked={cod}
                onChange={(e) => filter(setCod)(e.target.checked)}
              />
              Cash on delivery
            </label>
          </>
        )}
        <div className="flex items-center gap-2 text-sm text-ink-500">
          <input
            type="date"
            className="input w-auto"
            aria-label="From date"
            value={from}
            max={to || undefined}
            onChange={(e) => filter(setFrom)(e.target.value)}
          />
          to
          <input
            type="date"
            className="input w-auto"
            aria-label="To date"
            value={to}
            min={from || undefined}
            onChange={(e) => filter(setTo)(e.target.value)}
          />
        </div>
      </div>

      {view === 'sources' ? (
        <SourceSummary from={from} to={to} />
      ) : (
        <Card className="p-0 sm:p-0">
          <div className="flex flex-col gap-3 border-b border-ink-100 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="relative sm:w-72">
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
              <input
                className="input pl-9"
                placeholder="Order, customer, phone or tracking"
                value={search}
                onChange={(e) => filter(setSearch)(e.target.value)}
              />
            </div>
            <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 sm:pb-0">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => filter(setStatus)(f.value)}
                  className={cx(
                    'rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap transition',
                    status === f.value ? 'bg-ink-900 text-white' : 'text-ink-500 hover:bg-ink-100 hover:text-ink-900',
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {sales.isPending ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : !sales.data?.items.length ? (
            <EmptyState
              icon={<ShoppingBag className="size-5" />}
              title="No orders here"
              action={
                <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
                  Create an order
                </button>
              }
            >
              Orders from the ERP, phone and every storefront appear in this list.
            </EmptyState>
          ) : (
            <>
              {/* Phones: cards */}
              <ul className="divide-y divide-ink-100 md:hidden">
                {sales.data.items.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
                      onClick={() => setOpenId(s.id)}
                    >
                      <BrandDot color={s.storefront?.theme?.colors?.primary} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{s.customer?.name ?? 'Walk-in customer'}</p>
                        <p className="truncate text-xs text-ink-500">
                          {[s.number, s.storefront?.name, sourceLabel(s.source), formatDate(s.saleDate)]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium">{formatInr(s.total)}</p>
                        <Badge tone={statusTone(s.status)} className="mt-1">
                          {titleCase(s.status)}
                        </Badge>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
              {/* Tablets and up: table */}
              <div className="table-wrap hidden px-2 pb-2 md:block">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Customer</th>
                      <th>Brand</th>
                      <th>Source</th>
                      {scope === ALL && <th>Company</th>}
                      <th>Date</th>
                      <th className="text-right">Total</th>
                      <th>Payment</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sales.data.items.map((s) => (
                      <tr key={s.id} className="clickable" onClick={() => setOpenId(s.id)}>
                        <td className="font-medium">{s.number}</td>
                        <td>
                          <p>{s.customer?.name ?? 'Walk-in'}</p>
                          {s.customer?.phone && <p className="text-xs text-ink-400">{s.customer.phone}</p>}
                        </td>
                        <td>
                          <span className="flex items-center gap-2">
                            <BrandDot color={s.storefront?.theme?.colors?.primary} />
                            {s.storefront?.name ?? 'No brand'}
                          </span>
                        </td>
                        <td className="text-ink-500">{sourceLabel(s.source)}</td>
                        {scope === ALL && <td className="text-ink-500">{s.company.name}</td>}
                        <td className="text-ink-500">{formatDate(s.saleDate)}</td>
                        <td className="text-right font-medium tabular-nums">{formatInr(s.total)}</td>
                        <td>
                          <span className="flex gap-1">
                            <Badge tone={paymentTone(s.paymentStatus)}>{titleCase(s.paymentStatus)}</Badge>
                            {s.isCod && <Badge>COD</Badge>}
                          </span>
                        </td>
                        <td>
                          <Badge tone={statusTone(s.status)}>{titleCase(s.status)}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>
      )}
      {view === 'orders' && <Pager page={page} pages={pages} total={total ?? 0} onPage={setPage} />}

      <OrderDrawer id={openId} onClose={() => setOpenId(null)} />
      <NewOrderDrawer open={creating} onClose={() => setCreating(false)} onCreated={(s) => setOpenId(s.id)} />
    </>
  );
}

function OrderDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const qc = useQueryClient();
  const order = useQuery({ queryKey: ['sale', id], queryFn: () => api.sales.get(id!), enabled: !!id });
  const s = order.data;
  const refresh = (updated: unknown) => {
    qc.setQueryData(['sale', id], updated);
    void qc.invalidateQueries({ queryKey: ['sales'] });
    void qc.invalidateQueries({ queryKey: ['dashboard'] });
    void qc.invalidateQueries({ queryKey: ['stock'] });
    void qc.invalidateQueries({ queryKey: ['sale-summary'] });
    void qc.invalidateQueries({ queryKey: ['stickers'] });
  };
  const advance = useMutation({
    mutationFn: (status: SaleStatus) => api.sales.advance(s!.id, s!.companyId, status),
    onSuccess: (u) => {
      refresh(u);
      toast.success(`Order ${u.number} is now ${titleCase(u.status).toLowerCase()}`);
    },
  });
  const cancel = useMutation({
    mutationFn: () => api.sales.cancel(s!.id, s!.companyId),
    onSuccess: (u) => {
      refresh(u);
      toast.success(`Order ${u.number} cancelled; stock returned`);
    },
  });
  const pay = useMutation({
    mutationFn: (p: PaymentInput) => api.sales.recordPayment(s!.id, s!.companyId, p),
    onSuccess: (u) => {
      refresh(u);
      void qc.invalidateQueries({ queryKey: ['customers'] });
      toast.success(`Payment saved on ${u.number}`);
    },
  });
  const setSource = useMutation({
    mutationFn: (source: SourceGroup) => api.sales.update(s!.id, s!.companyId, { source }),
    onSuccess: (u) => {
      refresh(u);
      toast.success(`${u.number} is now from ${sourceLabel(u.source).toLowerCase()}`);
    },
  });
  const [shipping, setShipping] = useState(false);
  useEffect(() => setShipping(false), [id]);
  const next = s ? nextStep(s.status) : null;
  const stepIndex = s ? ORDER_STEPS.indexOf(s.status) : -1;
  const due = s ? Math.round((Number(s.total) - Number(s.amountPaid)) * 100) / 100 : 0;
  const later = s ? ORDER_STEPS.slice(stepIndex + 1) : [];
  const advanceDue = s?.isCod ? Math.max(0, Number(s.advanceAmount) - Number(s.amountPaid)) : 0;

  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      wide
      title={s ? `Order ${s.number}` : 'Order'}
      subtitle={
        s &&
        [s.storefront?.name ?? 'No brand', s.company.name, sourceLabel(s.source), formatDateTime(s.saleDate)]
          .filter((v, i, a) => a.indexOf(v) === i)
          .join(' · ')
      }
      footer={
        s &&
        s.status !== 'CANCELLED' && (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            {s.status !== 'COMPLETED' && s.status !== 'DELIVERED' ? (
              <button type="button" className="btn-danger" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
                <XCircle className="size-4" /> Cancel order
              </button>
            ) : (
              <span />
            )}
            {next && (
              <div className="flex gap-2">
                {later.length > 1 && (
                  <select
                    className="input w-auto"
                    aria-label="Move straight to"
                    value=""
                    disabled={advance.isPending}
                    onChange={(e) => e.target.value && advance.mutate(e.target.value as SaleStatus)}
                  >
                    <option value="">Move to…</option>
                    {later.map((x) => (
                      <option key={x} value={x}>
                        {titleCase(x)}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  className="btn-primary flex-1"
                  disabled={advance.isPending}
                  onClick={() => advance.mutate(next)}
                >
                  {advance.isPending ? <Spinner /> : <Check className="size-4" />} {STEP_ACTION[next]}
                </button>
              </div>
            )}
          </div>
        )
      }
    >
      {!s ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <div className="space-y-5">
          {s.status === 'CANCELLED' ? (
            <div className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
              This order was cancelled and its stock returned.
            </div>
          ) : (
            <ol className="grid grid-cols-7 gap-1">
              {ORDER_STEPS.map((step, i) => (
                <li key={step} className="text-center">
                  <div
                    className={cx(
                      'h-1.5 rounded-full',
                      i <= stepIndex ? 'bg-gradient-to-r from-gold-400 to-gold-500' : 'bg-ink-200',
                    )}
                  />
                  <p
                    className={cx(
                      'mt-1.5 text-[10px] font-medium sm:text-[11px]',
                      i <= stepIndex ? 'text-ink-800' : 'text-ink-400',
                    )}
                  >
                    {titleCase(step)}
                  </p>
                </li>
              ))}
            </ol>
          )}
          <ErrorText error={advance.error ?? cancel.error ?? setSource.error} />

          {s.referral && (
            <Link
              to={`/affiliates/${s.referral.affiliate.storefrontId}/${s.referral.affiliate.id}?tab=orders`}
              className="flex items-center justify-between gap-3 rounded-xl bg-gold-50 px-4 py-3 text-sm hover:bg-gold-100"
            >
              <span>
                Brought in by <strong className="font-medium">{s.referral.affiliate.name}</strong>{' '}
                {s.referral.via === 'COUPON' ? 'with their coupon' : 'through their link'}
              </span>
              <span className="shrink-0 text-ink-500">
                {s.referral.status === 'REVERSED' ? 'No commission' : `${formatInr(s.referral.net)} commission`}
              </span>
            </Link>
          )}
          {s.status !== 'CANCELLED' && <InvoicePanel sale={s} onDone={() => void order.refetch()} />}
          {s.status !== 'CANCELLED' && (
            <CataloguePanel
              key={s.id}
              companyId={s.companyId}
              storefrontId={s.storefront?.id}
              saleId={s.id}
              itemCount={s.items.length}
              onSent={() => void order.refetch()}
            />
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="card p-4">
              <p className="label">Customer</p>
              <p className="font-medium">{s.customer?.name ?? 'Walk-in customer'}</p>
              {s.customer?.phone && <p className="text-sm text-ink-500">{s.customer.phone}</p>}
              {s.customer?.email && <p className="text-sm text-ink-500">{s.customer.email}</p>}
              <label className="mt-3 flex items-center gap-2 text-sm text-ink-500">
                Source
                <select
                  className="input h-8 w-auto py-0"
                  value={sourceGroup(s.source)}
                  disabled={!!s.accessToken || setSource.isPending}
                  onChange={(e) => setSource.mutate(e.target.value as SourceGroup)}
                >
                  {SOURCES.map((x) => (
                    <option key={x.value} value={x.value}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="card p-4">
              <p className="label">Payment</p>
              <div className="flex items-center gap-2">
                <Badge tone={paymentTone(s.paymentStatus)}>{titleCase(s.paymentStatus)}</Badge>
                {s.paymentMethod && <span className="text-sm text-ink-500">{titleCase(s.paymentMethod)}</span>}
              </div>
              <p className="mt-1 text-sm text-ink-500">
                Received {formatInr(s.amountPaid)}
                {due > 0 && <span className="text-red-600"> · {formatInr(due)} due</span>}
              </p>
              {s.isCod && due > 0 && s.status !== 'CANCELLED' && (
                <p className="mt-2 rounded-lg bg-gold-50 px-3 py-2 text-sm text-gold-800">
                  {advanceDue > 0
                    ? `Waiting for ${formatInr(advanceDue)} advance, then ${formatInr(due - advanceDue)} on delivery`
                    : `Collect ${formatInr(due)} on delivery`}
                </p>
              )}
            </div>
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="label mb-0">Delivery</p>
              {!shipping && s.status !== 'CANCELLED' && (
                <div className="flex gap-2">
                  {s.shippingAddress && (
                    <Link to={`/shipping?ids=${s.id}`} className="btn-secondary h-9">
                      <Printer className="size-4" /> Shipping sticker
                    </Link>
                  )}
                  <button type="button" className="btn-ghost h-9" onClick={() => setShipping(true)}>
                    {s.shippingAddress ? <Pencil className="size-4" /> : <Truck className="size-4" />}
                    {s.shippingAddress ? 'Edit' : 'Add address'}
                  </button>
                </div>
              )}
            </div>
            {shipping ? (
              <div className="mt-3">
                <ShipmentForm
                  order={{
                    id: s.id,
                    companyId: s.companyId,
                    address: {
                      line1: '',
                      city: '',
                      state: '',
                      pincode: '',
                      ...s.shippingAddress,
                      name: s.shippingAddress?.name ?? s.customer?.name ?? '',
                      phone: s.shippingAddress?.phone ?? s.customer?.phone ?? '',
                    },
                    courier: s.courier,
                    trackingNumber: s.trackingNumber,
                    packageCount: s.packageCount,
                    packageWeight: s.packageWeight === null ? null : Number(s.packageWeight),
                  }}
                  onSaved={(u) => {
                    refresh(u);
                    setShipping(false);
                  }}
                  onCancel={() => setShipping(false)}
                />
              </div>
            ) : s.shippingAddress ? (
              <div className="mt-2 grid gap-3 text-sm sm:grid-cols-2">
                <p className="whitespace-pre-line text-ink-700">
                  {[s.shippingAddress.name ?? s.customer?.name, ...addressLines(s.shippingAddress)]
                    .filter(Boolean)
                    .join('\n')}
                </p>
                <div className="text-ink-500">
                  <p>{s.courier ?? 'No courier yet'}</p>
                  {s.trackingNumber && <p className="font-mono text-ink-900">{s.trackingNumber}</p>}
                  <p>
                    {s.packageCount} parcel{s.packageCount === 1 ? '' : 's'}
                    {s.packageWeight && ` · ${Number(s.packageWeight)} kg`}
                  </p>
                  <p>{s.stickerPrintedAt ? `Sticker printed ${formatDateTime(s.stickerPrintedAt)}` : ''}</p>
                </div>
              </div>
            ) : (
              <p className="mt-1 text-sm text-ink-500">Collected by the customer, or no address yet.</p>
            )}
          </div>

          {due > 0 && s.status !== 'CANCELLED' && (
            <RecordPayment
              key={`${s.id}-${s.isCod && advanceDue === 0}`}
              defaultMethod={s.isCod && advanceDue === 0 ? 'CASH' : 'UPI'}
              due={due}
              label={
                s.isCod && advanceDue === 0 ? 'Record the cash collected on delivery' : 'Record a payment received'
              }
              pending={pay.isPending}
              error={pay.error}
              onSubmit={(p) => pay.mutate(p)}
            />
          )}
          <PaymentHistory payments={s.payments} />

          <div className="card overflow-hidden">
            <ul className="divide-y divide-ink-100">
              {s.items.map((it) => (
                <li key={it.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{it.productName}</p>
                    <p className="text-xs text-ink-400">
                      {it.sku} · {it.quantity} × {formatInr(it.unitPrice)}
                      {Number(it.discount) > 0 && (
                        <span className="text-emerald-700"> · −{formatInr(it.discount)}</span>
                      )}
                    </p>
                  </div>
                  <span className="tabular-nums">{formatInr(it.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <div className="space-y-1 border-t border-ink-200 bg-ivory px-4 py-3 text-sm">
              {Number(s.discountTotal) > 0 && (
                <>
                  <p className="flex justify-between text-ink-500">
                    Items <span>{formatInr(s.subtotal)}</span>
                  </p>
                  {discountRows(s).map((d) => (
                    <p key={d.label} className="flex justify-between gap-4 text-emerald-700">
                      {d.label} <span>−{formatInr(d.amount)}</span>
                    </p>
                  ))}
                </>
              )}
              {Number(s.shippingTotal ?? 0) > 0 && (
                <p className="flex justify-between text-ink-500">
                  Delivery <span>{formatInr(s.shippingTotal!)}</span>
                </p>
              )}
              <p className="flex justify-between font-medium">
                Total <span className="font-display text-lg">{formatInr(s.total)}</span>
              </p>
            </div>
          </div>

          <div>
            <p className="label">History</p>
            <ol className="relative ml-2 space-y-4 border-l border-ink-200 pl-5">
              {s.events.map((e) => (
                <li key={e.id} className="relative">
                  <span
                    className={cx(
                      'absolute top-1 -left-[25px] size-2.5 rounded-full ring-4 ring-ivory',
                      e.status === 'CANCELLED' ? 'bg-red-500' : 'bg-gold-500',
                    )}
                  />
                  <p className="text-sm font-medium">{titleCase(e.status)}</p>
                  <p className="text-xs text-ink-500">
                    {e.user?.name ?? 'Customer on the website'} · {formatDateTime(e.createdAt)}
                  </p>
                  {e.note && <p className="mt-0.5 text-xs text-ink-500">{e.note}</p>}
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs text-ink-400">Sales person: {s.salesPerson?.name ?? '—'}</p>
          </div>
        </div>
      )}
    </Drawer>
  );
}

/** What makes up an order's discount: the order discount, offers used, and whatever was given on lines. */
function discountRows(s: SaleDetail) {
  const rows: { label: string; amount: number }[] = [];
  const order = Number(s.orderDiscountAmount);
  if (order > 0) {
    const percent = s.orderDiscountType === 'PERCENT' ? ` ${Number(s.orderDiscountValue)}%` : '';
    rows.push({
      label: `Order discount${percent}${s.orderDiscountReason ? ` (${s.orderDiscountReason})` : ''}`,
      amount: order,
    });
  }
  // A free-delivery offer lowers the delivery charge, not the items.
  let left = Number(s.discountTotal) - order;
  for (const o of s.redemptions) {
    const amount = Number(o.amount);
    if (o.discount.type === 'FREE_SHIPPING' || amount <= 0) continue;
    rows.push({ label: o.discount.code ? `${o.discount.name} (${o.discount.code})` : o.discount.name, amount });
    left -= amount;
  }
  if (left > 0.005) rows.push({ label: 'Line discounts', amount: left });
  return rows;
}

/** Downloads the order as Excel, with the customer's details and a photo of every item. */
function OrderExcel({ sale }: { sale: SaleDetail }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost h-9 px-2.5 text-ink-600"
      disabled={busy}
      title="Excel with customer details and item photos"
      onClick={async () => {
        setBusy(true);
        try {
          saveBlob(await api.sales.xlsx(sale.id), `Order-${sale.number}.xlsx`);
        } catch (e) {
          toast.error('Could not make the Excel', { description: (e as Error).message });
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Spinner /> : <FileSpreadsheet className="size-4" />} Order Excel
    </button>
  );
}

/** Shows the order's invoice, or raises one with the customer's state and GSTIN. */
function InvoicePanel({ sale, onDone }: { sale: SaleDetail; onDone: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { me } = useSession();
  const [open, setOpen] = useState(false);
  // GST follows where the goods go.
  const [placeOfSupply, setPlaceOfSupply] = useState(sale.shippingAddress?.state ?? '');
  const [gstin, setGstin] = useState('');
  const create = useMutation({
    mutationFn: () =>
      api.invoices.create({
        companyId: sale.companyId,
        saleId: sale.id,
        placeOfSupply: placeOfSupply.trim() || undefined,
        billTo: gstin.trim()
          ? {
              name: sale.customer?.name ?? 'Walk-in customer',
              phone: sale.customer?.phone ?? null,
              email: sale.customer?.email ?? null,
              gstin: gstin.trim().toUpperCase(),
              address:
                sale.customer?.address ?? (sale.shippingAddress ? addressLines(sale.shippingAddress).join(', ') : null),
            }
          : undefined,
      }),
    onSuccess: (inv) => {
      void qc.invalidateQueries({ queryKey: ['invoices'] });
      toast.success(`Invoice ${inv.number} raised`);
      onDone();
      navigate(`/invoices/${inv.id}`);
    },
  });
  if (sale.invoice)
    return (
      <div className="flex items-center gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm ring-1 ring-emerald-100">
        <FileText className="size-4 text-emerald-700" />
        <span className="flex-1 text-emerald-900">
          Invoice <span className="font-medium">{sale.invoice.number}</span>
        </span>
        <OrderExcel sale={sale} />
        {canAccount(me, sale.companyId) && (
          <Link
            to={`/accounting?tab=notes&new=CREDIT&doc=${sale.id}`}
            className="font-medium text-emerald-800 hover:underline"
          >
            Return items
          </Link>
        )}
        <Link to={`/invoices/${sale.invoice.id}`} className="font-medium text-emerald-800 hover:underline">
          Open invoice
        </Link>
      </div>
    );
  return (
    <div className="rounded-xl bg-ivory px-4 py-3 text-sm ring-1 ring-ink-100">
      <div className="flex items-center gap-3">
        <FileText className="size-4 text-ink-500" />
        <span className="flex-1 text-ink-700">No invoice yet</span>
        <OrderExcel sale={sale} />
        {!open && (
          <button type="button" className="btn-secondary h-9" onClick={() => setOpen(true)}>
            Create invoice
          </button>
        )}
      </div>
      {open && (
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
          <Field label="Customer's state" hint="Empty: same as your company (CGST + SGST)">
            <input
              className="input"
              placeholder="e.g. Maharashtra"
              value={placeOfSupply}
              onChange={(e) => setPlaceOfSupply(e.target.value)}
            />
          </Field>
          <Field label="Customer GSTIN (optional)">
            <input
              className="input font-mono uppercase"
              maxLength={15}
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
            />
          </Field>
          <button
            type="button"
            className="btn-gold h-11 sm:mt-[1.625rem]"
            disabled={create.isPending}
            onClick={() => create.mutate()}
          >
            {create.isPending ? <Spinner /> : <FileText className="size-4" />} Raise invoice
          </button>
          <div className="sm:col-span-3">
            <ErrorText error={create.error} />
          </div>
        </div>
      )}
    </div>
  );
}
