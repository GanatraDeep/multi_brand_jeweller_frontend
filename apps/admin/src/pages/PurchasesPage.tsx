import { formatInr, type PaymentInput, type PaymentMethod, type PurchaseLinesPreview, toNumber } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, PackagePlus, Plus, Printer, Search, Truck, X } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { type GstDraft, GstFields, noGst } from '../components/accounting/VoucherForm';
import { PaymentHistory, RecordPayment } from '../components/RecordPayment';
import { emptyLine, type Line, LineItems, skuIndex } from '../components/LineItems';
import {
  type DesignDraft,
  designsTotal,
  emptyDesign,
  NewDesignLines,
  toNewProductLines,
} from '../components/NewDesignLines';
import { PurchaseLineExtra, resolveLine, toPurchaseLine } from '../components/PurchaseLineExtra';
import { emptyVendor, toVendorDraft, toVendorInput, type VendorDraft, VendorFields } from '../components/VendorFields';
import { RowIssues, SheetDrop, TemplateButton } from '../components/SheetImport';
import { Badge, Card, Drawer, EmptyState, ErrorText, Field, PageHeader, Skeleton, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useCanPrice, useCatalogueSettings } from '../lib/catalogue';
import { formatDate, PAYMENT_METHODS, paymentTone, titleCase } from '../lib/format';
import { canAccount } from '../lib/people';
import { useSession } from '../lib/session';

export function PurchasesPage() {
  const { scope, scopedCompany } = useSession();
  const [search, setSearch] = useState('');
  // Reports link straight to one bill with ?open=<id>.
  const [openId, setOpenId] = useState(() => new URLSearchParams(window.location.search).get('open'));
  // "Add through a purchase" on the Products page opens the form straight away.
  const [creating, setCreating] = useState(!!(useLocation().state as { create?: boolean } | null)?.create);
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
        subtitle="Stock coming in from vendors. Purchases are central by default and fill the shared stock every brand sells from."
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
            {purchases.data?.total ?? 0} bills{scopedCompany ? ` · ${scopedCompany.name} and central` : ' · all brands'}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium tracking-wide text-ink-500 uppercase">Due to vendors</p>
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
              placeholder="Bill no., vendor, GST or mobile"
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
            Record what you buy from vendors and stock updates automatically.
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
                      <p className="truncate text-sm font-medium">{p.supplier?.name ?? 'No vendor'}</p>
                      <p className="truncate text-xs text-ink-500">
                        {p.number} · {p.company?.name ?? 'Central'} · {formatDate(p.purchaseDate)}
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
                    <th>Vendor</th>
                    <th>Billed to</th>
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
                      <td>
                        <BilledTo company={p.company} />
                      </td>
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

function BilledTo({ company }: { company: { name: string } | null }) {
  return company ? <span className="text-ink-600">{company.name}</span> : <Badge tone="gold">Central</Badge>;
}

function PurchaseDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const purchase = useQuery({ queryKey: ['purchase', id], queryFn: () => api.purchases.get(id!), enabled: !!id });
  const p = purchase.data;
  const navigate = useNavigate();
  const { me } = useSession();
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
      subtitle={
        p &&
        `${p.company?.name ?? 'Central purchase'} · ${formatDate(p.purchaseDate)} ${p.billNumber ? ` · bill ${p.billNumber}` : ''} · by ${p.createdBy.name}`
      }
      footer={
        p && (
          <div className="flex flex-wrap justify-end gap-2">
            {canAccount(me, p.companyId) && (
              <Link className="btn-secondary" to={`/accounting?tab=notes&kind=DEBIT&new=DEBIT&doc=${p.id}`}>
                Return to vendor
              </Link>
            )}
            <button
              type="button"
              className="btn-gold"
              onClick={() =>
                navigate('/labels', {
                  state: { items: p.items.map((i) => ({ sku: i.variant.sku, pieces: i.quantity })) },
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
              <p className="text-xs text-ink-500">Vendor</p>
              <p className="mt-1 font-medium">{p.supplier?.name ?? '—'}</p>
              {p.supplier && (
                <div className="mt-1 space-y-0.5 text-xs text-ink-500">
                  {p.supplier.gstin && <p className="font-mono">GST {p.supplier.gstin}</p>}
                  {p.supplier.phone && <p>{p.supplier.phone}</p>}
                  {p.supplier.address && <p>{p.supplier.address}</p>}
                </div>
              )}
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
              label="Record a payment to the vendor"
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
                  <th className="text-right">Weight</th>
                  <th className="text-right">Sale price</th>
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
                    <td className="text-right tabular-nums text-ink-500">
                      {i.weightGrams ? `${toNumber(i.weightGrams)} g` : '—'}
                    </td>
                    <td className="text-right tabular-nums text-ink-500">
                      {i.salePrice ? formatInr(i.salePrice) : '—'}
                    </td>
                    <td className="text-right tabular-nums">{formatInr(i.unitCost)}</td>
                    <td className="text-right font-medium tabular-nums">{formatInr(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                {p.gstMode !== 'NONE' && (
                  <tr>
                    <td colSpan={5} className="text-right text-ink-500">
                      {toNumber(p.gstRate)}% GST {p.gstMode === 'ADDED' ? 'added' : 'included'}, claimed by{' '}
                      {p.gstCompany?.name}
                    </td>
                    <td className="text-right tabular-nums">{formatInr(p.gstAmount)}</td>
                  </tr>
                )}
                <tr>
                  <td colSpan={5} className="text-right font-medium">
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
  const { companies, storefronts } = useSession();
  const categories = useQuery({ queryKey: ['categories'], queryFn: api.categories.list, enabled: open });
  const [designs, setDesigns] = useState<DesignDraft[]>([]);
  const products = useQuery({
    queryKey: ['products', 'all-for-lines'],
    queryFn: () => api.products.list({ pageSize: 200 }),
    enabled: open,
  });
  const [companyId, setCompanyId] = useState('');
  const [vendor, setVendor] = useState<VendorDraft>(emptyVendor);
  const vendors = useQuery({ queryKey: ['vendors'], queryFn: api.purchases.vendors, enabled: open });
  const { pricing } = useCatalogueSettings();
  const canPrice = useCanPrice();
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [notes, setNotes] = useState('');
  const [billNumber, setBillNumber] = useState('');
  const [gst, setGst] = useState<GstDraft>(noGst);
  const [gstCompany, setGstCompany] = useState('');
  const index = useMemo(() => skuIndex(products.data?.items), [products.data]);
  const [importing, setImporting] = useState(false);

  const create = useMutation({
    mutationFn: () =>
      api.purchases.create({
        companyId: companyId || undefined,
        supplier: toVendorInput(vendor),
        purchaseDate: new Date(purchaseDate).toISOString(),
        items: [
          ...lines
            .filter((l) => l.sku.trim())
            .map((l) => toPurchaseLine(l, index.get(l.sku), pricing, storefronts, canPrice)),
          ...toNewProductLines(designs, categories.data ?? [], storefronts, pricing),
        ],
        amountPaid: Number(amountPaid || 0),
        paymentMethod,
        notes: notes || undefined,
        billNumber: billNumber.trim() || undefined,
        gst:
          gst.mode === 'NONE'
            ? undefined
            : {
                mode: gst.mode,
                rate: Number(gst.rate),
                interState: gst.interState,
                companyId: companyId || gstCompany || undefined,
              },
      }),
    onSuccess: (p) => {
      toast.success(
        designs.length
          ? `Purchase ${p.number} saved; ${designs.length} new product${designs.length === 1 ? '' : 's'} added to the catalogue`
          : `Purchase ${p.number} saved; stock updated`,
      );
      if (p.pricesSentForApproval) toast.info('The new sale prices were sent to the owner for approval');
      for (const key of ['purchases', 'stock', 'products', 'dashboard', 'categories', 'product', 'vendors'])
        void qc.invalidateQueries({ queryKey: [key] });
      setVendor(emptyVendor);
      setLines([emptyLine()]);
      setDesigns([]);
      setAmountPaid('');
      setNotes('');
      setBillNumber('');
      setGst(noGst);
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
          <button type="submit" form="new-purchase" className="btn-gold" disabled={create.isPending}>
            {create.isPending ? <Spinner /> : <PackagePlus className="size-4" />} Save purchase
          </button>
        </div>
      }
    >
      <form id="new-purchase" onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Billed to"
            hint={companyId ? "Recorded in this company's books" : 'Shared stock for every brand'}
          >
            <select className="input" value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
              <option value="">Central (all brands)</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Bill date">
            <input
              className="input"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
            />
          </Field>
          <Field label="Vendor's bill number">
            <input
              className="input"
              maxLength={60}
              value={billNumber}
              onChange={(e) => setBillNumber(e.target.value)}
            />
          </Field>
        </div>
        <VendorFields value={vendor} onChange={setVendor} vendors={vendors.data ?? []} />
        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="label mb-0">Items received</p>
            <button type="button" className="btn-ghost h-8 px-2 text-xs" onClick={() => setImporting((v) => !v)}>
              <FileSpreadsheet className="size-4" /> {importing ? 'Close import' : 'Import from Excel'}
            </button>
          </div>
          {importing && (
            <LinesImport
              onAdd={(added, newDesigns, sheetVendor) => {
                if (sheetVendor) setVendor(sheetVendor);
                setLines((cur) => {
                  const kept = [...cur.filter((l) => l.sku.trim()), ...added];
                  return kept.length ? kept : [emptyLine()];
                });
                setDesigns((cur) => [...cur, ...newDesigns]);
                setImporting(false);
              }}
            />
          )}
          <LineItems
            lines={lines}
            onChange={setLines}
            index={index}
            priceLabel="Cost / pc"
            priceRequired
            optional={designs.length > 0}
            autoPrice={(l) => resolveLine(l, index.get(l.sku), pricing, storefronts).cost}
            extra={(line, change) => (
              <PurchaseLineExtra
                line={line}
                info={index.get(line.sku)}
                onChange={change}
                pricing={pricing}
                storefronts={storefronts}
                canPrice={canPrice}
              />
            )}
          />
        </div>
        <div>
          <p className="label">New designs</p>
          <NewDesignLines
            designs={designs}
            onChange={setDesigns}
            categories={categories.data ?? []}
            pricing={pricing}
            storefronts={storefronts}
          />
          {designs.length > 0 && (
            <p className="mt-2 text-right text-sm text-ink-500">
              Bill total{' '}
              <span className="ml-1 font-display text-xl text-ink-950">
                {formatInr(
                  lines.reduce(
                    (s, l) =>
                      s +
                      Number(l.quantity || 0) *
                        Number(resolveLine(l, index.get(l.sku), pricing, storefronts).cost || 0),
                    0,
                  ) + designsTotal(designs, categories.data ?? [], pricing, storefronts),
                )}
              </span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-4 rounded-2xl bg-white p-4 ring-1 ring-ink-100">
          <GstFields value={gst} onChange={setGst} />
          {gst.mode !== 'NONE' && !companyId && (
            <Field label="GST number on the bill">
              <select
                className="input w-auto"
                required
                value={gstCompany}
                onChange={(e) => setGstCompany(e.target.value)}
              >
                <option value="">Choose the brand…</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {gst.mode === 'ADDED' && (
            <p className="w-full text-sm text-ink-500">
              {gst.rate}% GST is added to the item costs in the bill's total.
            </p>
          )}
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

const sheetPrices = (prices: { storefrontId: string; price: number }[] = []) =>
  Object.fromEntries(prices.map((p) => [p.storefrontId, String(p.price)]));

/** Reads a purchase sheet and hands its vendor and checked lines to the purchase form. */
function LinesImport({
  onAdd,
}: {
  onAdd: (lines: Line[], designs: DesignDraft[], vendor: VendorDraft | undefined) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PurchaseLinesPreview | null>(null);
  const check = useMutation({
    mutationFn: (f: File) => api.imports.previewPurchaseLines(f, f.name),
    onSuccess: (p) => {
      setPreview(p);
      setVendorAt(0);
    },
  });
  // One bill has one vendor, so a sheet with several is entered a vendor at a time.
  const [vendorAt, setVendorAt] = useState(0);
  const vendors = preview?.vendors ?? [];
  const lines = preview?.lines.filter((l) => vendors.length < 2 || (l.vendor ?? 0) === vendorAt) ?? [];
  const valid = lines.filter((l) => !l.errors.length);
  const add = () => {
    // Rows naming the same new product (and category) become one design with a variation per row.
    const designs = new Map<string, DesignDraft>();
    for (const l of valid) {
      if (!l.newProduct) continue;
      const k = `${l.newProduct.name.toLowerCase()}|${l.newProduct.categoryId}`;
      const d = designs.get(k) ?? {
        ...emptyDesign(l.newProduct.categoryId),
        name: l.newProduct.name,
        cost: l.costCalculated ? undefined : String(l.unitCost ?? ''),
        price: String(l.salePrice ?? ''),
        weight: String(l.weightGrams ?? ''),
        brandPrices: sheetPrices(l.prices),
        fixed: [],
      };
      const attrs = l.newProduct.attributes;
      const hasAttrs = Object.keys(attrs).length > 0;
      if (hasAttrs) d.fixed = [...(d.fixed ?? []), attrs];
      const qk = hasAttrs ? JSON.stringify(attrs) : '';
      d.qty = { ...d.qty, [qk]: String(Number(d.qty[qk] || 0) + (l.quantity ?? 0)) };
      designs.set(k, d);
    }
    const drafts = [...designs.values()].map((d) => (d.fixed?.length ? d : { ...d, fixed: undefined }));
    onAdd(
      valid
        .filter((l) => !l.newProduct)
        .map((l) => ({
          ...emptyLine(),
          sku: l.sku!,
          quantity: String(l.quantity),
          price: l.costCalculated ? '' : String(l.unitCost ?? ''),
          salePrice: String(l.salePrice ?? ''),
          weight: String(l.weightGrams ?? ''),
          brandPrices: sheetPrices(l.prices),
        })),
      drafts,
      vendors[vendorAt] && toVendorDraft(vendors[vendorAt]),
    );
    toast.success(`${valid.length} lines added from ${file?.name}`);
  };
  return (
    <div className="mb-3 rounded-2xl bg-white p-4 ring-1 ring-gold-100">
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-sm text-ink-600">
          One sheet holds the vendor's details and every item with its quantity, sale price, cost and weight. For a
          design you don't have yet, leave SKU empty and fill New product name, Category and Variation.
        </p>
        <TemplateButton
          fetch={api.imports.purchaseTemplate}
          filename="ratnakosh-purchase-lines-template.xlsx"
          label="Template"
        />
      </div>
      <div className="mt-3">
        <SheetDrop
          compact
          file={file}
          busy={check.isPending}
          onFile={(f) => {
            setFile(f);
            setPreview(null);
            check.mutate(f);
          }}
        />
      </div>
      <ErrorText error={check.error} />
      {preview && (
        <div className="mt-3">
          {preview.columnsMissing.length > 0 && (
            <p className="mb-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              Missing column: {preview.columnsMissing.join(', ')}
            </p>
          )}
          {vendors.length > 1 && (
            <Field
              label="Vendor"
              className="mb-3"
              hint="A bill has one vendor. Save this one, then import the sheet again for the next."
            >
              <select className="input" value={vendorAt} onChange={(e) => setVendorAt(Number(e.target.value))}>
                {vendors.map((v, i) => (
                  <option key={`${v.name}|${v.gstin}`} value={i}>
                    {v.name} ({preview.lines.filter((l) => (l.vendor ?? 0) === i).length} rows)
                  </option>
                ))}
              </select>
            </Field>
          )}
          {vendors.length === 1 && (
            <p className="mb-2 text-sm text-ink-600">
              Vendor: <span className="font-medium text-ink-900">{vendors[0].name}</span>
            </p>
          )}
          <div className="table-wrap max-h-64 overflow-y-auto rounded-xl ring-1 ring-ink-100">
            <table className="table">
              <thead className="sticky top-0 bg-white">
                <tr>
                  <th>Row</th>
                  <th>Item</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Sale price</th>
                  <th className="text-right">Cost</th>
                  <th>Check</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => (
                  <tr key={l.row} className={l.errors.length ? 'bg-red-50/40' : undefined}>
                    <td className="text-ink-400 tabular-nums">{l.row}</td>
                    <td>
                      <p className="font-medium">{l.name ?? '—'}</p>
                      {l.newProduct ? (
                        <Badge tone="gold">New in {l.newProduct.categoryName}</Badge>
                      ) : (
                        <p className="font-mono text-xs text-ink-400">{l.sku}</p>
                      )}
                    </td>
                    <td className="text-right tabular-nums">{l.quantity ?? '—'}</td>
                    <td className="text-right tabular-nums">
                      {l.salePrice !== undefined ? formatInr(l.salePrice) : '—'}
                    </td>
                    <td className="text-right tabular-nums">
                      {l.unitCost !== undefined ? formatInr(l.unitCost) : '—'}
                    </td>
                    <td className="max-w-56">
                      <RowIssues errors={l.errors} warnings={l.warnings} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-end gap-3">
            {lines.length > valid.length && (
              <span className="text-xs text-ink-500">
                {lines.length - valid.length} rows with errors will be left out
              </span>
            )}
            <button type="button" className="btn-secondary" onClick={() => setPreview(null)}>
              <X className="size-4" /> Discard
            </button>
            <button type="button" className="btn-gold" disabled={!valid.length} onClick={add}>
              Add {valid.length} line{valid.length === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
