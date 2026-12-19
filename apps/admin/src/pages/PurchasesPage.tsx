import { formatInr, type PaymentInput, type PaymentMethod } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PackagePlus, Plus, Printer, Search, Truck } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { PaymentHistory, RecordPayment } from '../components/RecordPayment';
import { emptyLine, type Line, LineItems, skuIndex } from '../components/LineItems';
import { Badge, Card, Drawer, EmptyState, ErrorText, Field, PageHeader, Skeleton, Spinner } from '../components/ui';
import { ALL, api } from '../lib/api';
import { formatDate, PAYMENT_METHODS, paymentTone, titleCase } from '../lib/format';
import { useSession } from '../lib/session';

export function PurchasesPage() {
  const { scope, scopedCompany } = useSession();
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const purchases = useQuery({
    queryKey: ['purchases', scope, search],
    queryFn: () => api.purchases.list({ search: search || undefined, pageSize: 100 }),
  });
  const items = purchases.data?.items ?? [];
  const totalSpent = items.reduce((s, p) => s + Number(p.total), 0);
  const totalDue = items.reduce((s, p) => s + Number(p.total) - Number(p.amountPaid), 0);

  return (
    <>
      <PageHeader
        title="Purchases"
        subtitle="Stock coming in from suppliers. Every purchase adds pieces to the shared inventory."
        actions={
          <button type="button" className="btn-gold" onClick={() => setCreating(true)}>
            <Plus className="size-4" /> New purchase
          </button>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-4">
        <Card>
          <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">Purchased</p>
          <p className="mt-2 font-display text-2xl tabular-nums sm:text-3xl">{formatInr(totalSpent)}</p>
          <p className="mt-1 text-xs text-ink-400">
            {purchases.data?.total ?? 0} bills{scopedCompany ? ` · ${scopedCompany.name}` : ' · all brands'}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">Due to suppliers</p>
          <p className="mt-2 font-display text-2xl tabular-nums text-amber-600 sm:text-3xl">{formatInr(totalDue)}</p>
          <p className="mt-1 text-xs text-ink-400">Unpaid balance on listed bills</p>
        </Card>
      </div>

      <Card className="p-0 sm:p-0">
        <div className="border-b border-ink-100 p-4 sm:p-5">
          <div className="relative sm:w-72">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
            <input
              className="input pl-9"
              placeholder="Bill no. or supplier"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        {purchases.isPending ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !items.length ? (
          <EmptyState
            icon={<Truck className="size-5" />}
            title="No purchases yet"
            action={
              <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
                Record a purchase
              </button>
            }
          >
            Record what you buy from suppliers and stock updates automatically.
          </EmptyState>
        ) : (
          <>
            <ul className="divide-y divide-ink-100 md:hidden">
              {items.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
                    onClick={() => setOpenId(p.id)}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.supplier?.name ?? 'No supplier'}</p>
                      <p className="truncate text-xs text-ink-500">
                        {p.number} · {formatDate(p.purchaseDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">{formatInr(p.total)}</p>
                      <Badge tone={paymentTone(p.paymentStatus)} className="mt-1">
                        {titleCase(p.paymentStatus)}
                      </Badge>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
            <div className="table-wrap hidden px-2 pb-2 md:block">
              <table className="table">
                <thead>
                  <tr>
                    <th>Bill</th>
                    <th>Supplier</th>
                    {scope === ALL && <th>Company</th>}
                    <th>Date</th>
                    <th className="text-right">Items</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Paid</th>
                    <th>Payment</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((p) => (
                    <tr key={p.id} className="clickable" onClick={() => setOpenId(p.id)}>
                      <td className="font-medium">{p.number}</td>
                      <td>{p.supplier?.name ?? <span className="text-ink-400">—</span>}</td>
                      {scope === ALL && <td className="text-ink-500">{p.company.name}</td>}
                      <td className="text-ink-500">{formatDate(p.purchaseDate)}</td>
                      <td className="text-right tabular-nums">{p._count?.items ?? '—'}</td>
                      <td className="text-right font-medium tabular-nums">{formatInr(p.total)}</td>
                      <td className="text-right tabular-nums text-ink-500">{formatInr(p.amountPaid)}</td>
                      <td>
                        <Badge tone={paymentTone(p.paymentStatus)}>{titleCase(p.paymentStatus)}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
      <PurchaseDrawer id={openId} onClose={() => setOpenId(null)} />
      <NewPurchaseDrawer open={creating} onClose={() => setCreating(false)} onCreated={(id) => setOpenId(id)} />
    </>
  );
}

function PurchaseDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const purchase = useQuery({ queryKey: ['purchase', id], queryFn: () => api.purchases.get(id!), enabled: !!id });
  const p = purchase.data;
  const navigate = useNavigate();
  const due = p ? Number(p.total) - Number(p.amountPaid) : 0;
  const qc = useQueryClient();
  const pay = useMutation({
    mutationFn: (body: PaymentInput) => api.purchases.recordPayment(p!.id, p!.companyId, body),
    onSuccess: (u) => {
      qc.setQueryData(['purchase', id], u);
      void qc.invalidateQueries({ queryKey: ['purchases'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(`Payment saved on ${u.number}`);
    },
  });
  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      wide
      title={p ? `Purchase ${p.number}` : 'Purchase'}
      subtitle={p && `${p.company.name} · ${formatDate(p.purchaseDate)} · by ${p.createdBy.name}`}
      footer={
        p && (
          <div className="flex justify-end">
            <button
              type="button"
              className="btn-gold"
              onClick={() =>
                navigate('/labels', {
                  state: { items: p.items.map((i) => ({ sku: i.variant.sku, copies: i.quantity })) },
                })
              }
            >
              <Printer className="size-4" /> Print labels for this bill
            </button>
          </div>
        )
      }
    >
      {!p ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-ivory p-4">
              <p className="text-xs text-ink-500">Supplier</p>
              <p className="mt-1 font-medium">{p.supplier?.name ?? '—'}</p>
            </div>
            <div className="rounded-xl bg-ivory p-4">
              <p className="text-xs text-ink-500">Paid</p>
              <p className="mt-1 font-medium">
                {formatInr(p.amountPaid)}{' '}
                {p.paymentMethod && <span className="text-xs text-ink-400">via {titleCase(p.paymentMethod)}</span>}
              </p>
            </div>
            <div className="rounded-xl bg-ivory p-4">
              <p className="text-xs text-ink-500">Balance due</p>
              <p className={due > 0 ? 'mt-1 font-medium text-amber-600' : 'mt-1 font-medium text-emerald-600'}>
                {formatInr(due)}
              </p>
            </div>
          </div>
          {due > 0 && (
            <RecordPayment
              due={due}
              label="Record a payment to the supplier"
              pending={pay.isPending}
              error={pay.error}
              onSubmit={(body) => pay.mutate(body)}
            />
          )}
          <PaymentHistory payments={p.payments} />
          <div className="table-wrap rounded-xl ring-1 ring-ink-100">
            <table className="table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Cost</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {p.items.map((i) => (
                  <tr key={i.id}>
                    <td>
                      <p className="font-medium">{i.variant.product.name}</p>
                      <p className="font-mono text-xs text-ink-400">{i.variant.sku}</p>
                    </td>
                    <td className="text-right tabular-nums">{i.quantity}</td>
                    <td className="text-right tabular-nums">{formatInr(i.unitCost)}</td>
                    <td className="text-right font-medium tabular-nums">{formatInr(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className="text-right font-medium">
                    Total
                  </td>
                  <td className="text-right font-display text-lg tabular-nums">{formatInr(p.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          {p.notes && <p className="rounded-xl bg-ivory p-4 text-sm text-ink-600">{p.notes}</p>}
        </div>
      )}
    </Drawer>
  );
}

function NewPurchaseDrawer({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const qc = useQueryClient();
  const { companies, scopedCompany } = useSession();
  const products = useQuery({
    queryKey: ['products', 'all-for-lines'],
    queryFn: () => api.products.list({ pageSize: 200 }),
    enabled: open,
  });
  const [companyId, setCompanyId] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [notes, setNotes] = useState('');
  const index = useMemo(() => skuIndex(products.data?.items), [products.data]);
  const effectiveCompany = scopedCompany?.id ?? companyId;

  const create = useMutation({
    mutationFn: () =>
      api.purchases.create({
        companyId: effectiveCompany,
        supplierName: supplierName || undefined,
        purchaseDate: new Date(purchaseDate).toISOString(),
        items: lines.map((l) => ({ sku: l.sku, quantity: Number(l.quantity), unitCost: Number(l.price) })),
        amountPaid: Number(amountPaid || 0),
        paymentMethod,
        notes: notes || undefined,
      }),
    onSuccess: (p) => {
      toast.success(`Purchase ${p.number} saved; stock updated`);
      for (const key of ['purchases', 'stock', 'products', 'dashboard']) void qc.invalidateQueries({ queryKey: [key] });
      setSupplierName('');
      setLines([emptyLine()]);
      setAmountPaid('');
      setNotes('');
      onClose();
      onCreated(p.id);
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
      title="New purchase"
      subtitle="Stock in: pieces are added to inventory as soon as you save."
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            form="new-purchase"
            className="btn-gold"
            disabled={create.isPending || !effectiveCompany}
          >
            {create.isPending ? <Spinner /> : <PackagePlus className="size-4" />} Save purchase
          </button>
        </div>
      }
    >
      <form id="new-purchase" onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          {!scopedCompany && (
            <Field label="Billed to company">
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
          <Field label="Supplier">
            <input
              className="input"
              placeholder="e.g. Rajkot Kundan Works"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
            />
          </Field>
          <Field label="Bill date">
            <input
              className="input"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
            />
          </Field>
        </div>
        <div>
          <p className="label">Items received</p>
          <LineItems lines={lines} onChange={setLines} index={index} priceLabel="Cost / pc" priceRequired />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Amount paid (₹)">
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
