import { formatInr, type PaymentInput, type PaymentMethod, type SaleDetail, type SaleStatus } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, FileText, Plus, Search, ShoppingBag, XCircle } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { type FormEvent, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CataloguePanel } from '../components/CataloguePanel';
import { PaymentHistory, RecordPayment } from '../components/RecordPayment';
import { emptyLine, type Line, LineItems, skuIndex } from '../components/LineItems';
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
  Skeleton,
  Spinner,
} from '../components/ui';
import { ALL, api } from '../lib/api';
import {
  formatDate,
  formatDateTime,
  nextStep,
  ORDER_STEPS,
  PAYMENT_METHODS,
  paymentTone,
  STEP_ACTION,
  statusTone,
  titleCase,
} from '../lib/format';
import { useSession } from '../lib/session';

const FILTERS: { value: SaleStatus | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'CREATED', label: 'New' },
  { value: 'PROCESSING', label: 'Processing' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'PACKED', label: 'Packed' },
  { value: 'SHIPPED', label: 'Shipped' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export function OrdersPage() {
  const { scope, scopedCompany } = useSession();
  const [status, setStatus] = useState<SaleStatus | ''>('');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const sales = useQuery({
    queryKey: ['sales', scope, status, search],
    queryFn: () => api.sales.list({ status: status || undefined, search: search || undefined, pageSize: 100 }),
  });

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
      <Card className="p-0 sm:p-0">
        <div className="flex flex-col gap-3 border-b border-ink-100 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="relative sm:w-72">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
            <input
              className="input pl-9"
              placeholder="Order no., customer or phone"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 sm:pb-0">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                onClick={() => setStatus(f.value)}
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
                        {s.number} · {s.storefront?.name ?? titleCase(s.source)} · {formatDate(s.saleDate)}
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
                    <th>Brand / channel</th>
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
                          {s.storefront?.name ?? titleCase(s.source)}
                        </span>
                      </td>
                      {scope === ALL && <td className="text-ink-500">{s.company.name}</td>}
                      <td className="text-ink-500">{formatDate(s.saleDate)}</td>
                      <td className="text-right font-medium tabular-nums">{formatInr(s.total)}</td>
                      <td>
                        <Badge tone={paymentTone(s.paymentStatus)}>{titleCase(s.paymentStatus)}</Badge>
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
  const next = s ? nextStep(s.status) : null;
  const stepIndex = s ? ORDER_STEPS.indexOf(s.status) : -1;
  const due = s ? Number(s.total) - Number(s.amountPaid) : 0;

  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      wide
      title={s ? `Order ${s.number}` : 'Order'}
      subtitle={
        s &&
        [s.storefront?.name ?? titleCase(s.source), s.company.name, formatDateTime(s.saleDate)]
          .filter((v, i, a) => a.indexOf(v) === i)
          .join(' · ')
      }
      footer={
        s &&
        s.status !== 'CANCELLED' && (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            {s.status !== 'COMPLETED' ? (
              <button type="button" className="btn-danger" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
                <XCircle className="size-4" /> Cancel order
              </button>
            ) : (
              <span />
            )}
            {next && (
              <button
                type="button"
                className="btn-primary"
                disabled={advance.isPending}
                onClick={() => advance.mutate(next)}
              >
                {advance.isPending ? <Spinner /> : <Check className="size-4" />} {STEP_ACTION[next]}
              </button>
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
            <ol className="grid grid-cols-6 gap-1">
              {ORDER_STEPS.map((step, i) => (
                <li key={step} className="text-center">
                  <div
                    className={cx(
                      'h-1.5 rounded-full',
                      i <= stepIndex ? 'bg-gradient-to-r from-gold-400 to-gold-500' : 'bg-ink-200',
                    )}
                  />
                  <p className={cx('mt-1.5 text-[11px] font-medium', i <= stepIndex ? 'text-ink-800' : 'text-ink-400')}>
                    {titleCase(step)}
                  </p>
                </li>
              ))}
            </ol>
          )}
          <ErrorText error={advance.error ?? cancel.error} />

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
              {s.shippingAddress && (
                <p className="mt-2 text-sm whitespace-pre-line text-ink-600">
                  {[
                    s.shippingAddress.line1,
                    s.shippingAddress.line2,
                    s.shippingAddress.landmark,
                    `${s.shippingAddress.city}, ${s.shippingAddress.state} ${s.shippingAddress.pincode}`,
                  ]
                    .filter(Boolean)
                    .join('\n')}
                </p>
              )}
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
            </div>
          </div>

          {due > 0 && s.status !== 'CANCELLED' && (
            <RecordPayment
              due={due}
              label="Record a payment received"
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
                    </p>
                  </div>
                  <span className="tabular-nums">{formatInr(it.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <div className="space-y-1 border-t border-ink-200 bg-ivory px-4 py-3 text-sm">
              {Number(s.discountTotal) > 0 && (
                <p className="flex justify-between text-ink-500">
                  Discount{s.discountCodes?.length ? ` (${s.discountCodes.join(', ')})` : ''}{' '}
                  <span>−{formatInr(s.discountTotal)}</span>
                </p>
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

const DIRECT = '';

/** Shows the order's invoice, or raises one with the customer's state and GSTIN. */
function InvoicePanel({ sale, onDone }: { sale: SaleDetail; onDone: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [placeOfSupply, setPlaceOfSupply] = useState('');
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

/** Every product, so orders are not limited to the first page of the catalogue. */
async function allProducts() {
  const first = await api.products.list({ pageSize: 200 });
  const items = [...first.items];
  for (let page = 2; items.length < first.total; page++) {
    const next = await api.products.list({ pageSize: 200, page });
    if (!next.items.length) break;
    items.push(...next.items);
  }
  return { ...first, items };
}

function NewOrderDrawer({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (s: { id: string }) => void;
}) {
  const qc = useQueryClient();
  const { companies, storefronts, scopedCompany } = useSession();
  const products = useQuery({
    queryKey: ['products', 'all-for-order'],
    queryFn: allProducts,
    enabled: open,
  });
  const brandOptions = scopedCompany ? storefronts.filter((s) => s.companyId === scopedCompany.id) : storefronts;

  const [storefrontId, setStorefrontId] = useState(DIRECT);
  const [companyId, setCompanyId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [notes, setNotes] = useState('');

  const index = useMemo(() => skuIndex(products.data?.items, storefrontId || undefined), [products.data, storefrontId]);
  const storefront = storefronts.find((s) => s.id === storefrontId);
  const effectiveCompany = storefront?.companyId ?? scopedCompany?.id ?? companyId;

  const reset = () => {
    setCustomerName('');
    setCustomerPhone('');
    setLines([emptyLine()]);
    setAmountPaid('');
    setNotes('');
  };

  const create = useMutation({
    mutationFn: () =>
      api.sales.create({
        companyId: effectiveCompany,
        source: storefront ? 'ERP' : 'MANUAL',
        storefrontId: storefrontId || undefined,
        customer: customerName ? { name: customerName, phone: customerPhone || undefined } : undefined,
        items: lines.map((l) => ({
          sku: l.sku,
          quantity: Number(l.quantity),
          unitPrice: l.price ? Number(l.price) : undefined,
        })),
        amountPaid: Number(amountPaid || 0),
        paymentMethod,
        notes: notes || undefined,
      }),
    onSuccess: (s) => {
      toast.success(`Order ${s.number} created`);
      void qc.invalidateQueries({ queryKey: ['sales'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      void qc.invalidateQueries({ queryKey: ['stock'] });
      void qc.invalidateQueries({ queryKey: ['products'] });
      reset();
      onClose();
      onCreated(s);
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      wide
      title="New order"
      subtitle="Stock is reserved the moment the order is saved."
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="new-order" className="btn-gold" disabled={create.isPending || !effectiveCompany}>
            {create.isPending ? <Spinner /> : 'Create order'}
          </button>
        </div>
      }
    >
      <form id="new-order" onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Brand price list" hint="Prices fill in from the brand's list; type a price to override.">
            <select className="input" value={storefrontId} onChange={(e) => setStorefrontId(e.target.value)}>
              <option value={DIRECT}>Direct sale (enter prices)</option>
              {brandOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          {!storefront && !scopedCompany && (
            <Field label="Company">
              <select className="input" required value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
                <option value="">Select company…</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Customer name">
            <input
              className="input"
              placeholder="Walk-in if empty"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
            />
          </Field>
          <Field label="Phone">
            <input
              className="input"
              inputMode="tel"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
            />
          </Field>
        </div>

        <div>
          <p className="label">Items</p>
          <LineItems lines={lines} onChange={setLines} index={index} priceLabel="Unit price" priceRequired showStock />
        </div>
        <CataloguePanel
          companyId={effectiveCompany}
          storefrontId={storefrontId || undefined}
          itemCount={lines.filter((l) => l.sku).length}
          draft={() => ({
            customerName: customerName || undefined,
            customerPhone: customerPhone || undefined,
            items: lines
              .filter((l) => l.sku)
              .map((l) => ({
                sku: l.sku,
                quantity: Math.max(1, Number(l.quantity) || 1),
                price: l.price ? Number(l.price) : undefined,
              })),
          })}
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Amount received (₹)">
            <input
              className="input"
              type="number"
              min="0"
              step="0.01"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
            />
          </Field>
          <Field label="Payment method">
            <select
              className="input"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {titleCase(m)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Note">
            <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
        <ErrorText error={create.error} />
      </form>
    </Drawer>
  );
}
