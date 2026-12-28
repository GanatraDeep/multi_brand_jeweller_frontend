import { formatInr, type GstAmounts, type GstReport, type SupplierBill } from '@jeweller/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronDown, Lock } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { dayLabel, monthEnd, monthLabel, shiftMonth } from '../../lib/people';
import { useSession } from '../../lib/session';
import { Badge, Card, Drawer, EmptyState, ErrorText, Field, Segmented, Skeleton, Spinner } from '../ui';
import { ConfirmButton, ExcelButton, PeriodPicker, useBooks, useParams, usePeriod, useRefreshBooks } from './books';
import { type GstDraft, GstFields } from './VoucherForm';

const quarterStart = (m: string) => {
  const [y, mo] = m.split('-').map(Number);
  return `${y}-${String(Math.floor((mo - 1) / 3) * 3 + 1).padStart(2, '0')}`;
};

export function GstTab() {
  const { setup, one } = useBooks();
  const { setScope } = useSession();
  const [params, set] = useParams();
  const view = params.get('gst') === 'bills' ? 'bills' : 'return';
  const quarterly = params.get('every') === 'quarter';
  const now = setup.today.slice(0, 7);
  const month = params.get('month') ?? shiftMonth(now, -1);
  const first = quarterly ? quarterStart(month) : month;
  const end = monthEnd(quarterly ? shiftMonth(first, 2) : first);
  const period = { from: `${first}-01`, to: end };
  const step = quarterly ? 3 : 1;
  const options = Array.from({ length: quarterly ? 12 : 24 }, (_, i) =>
    shiftMonth(quarterly ? quarterStart(now) : now, -i * step),
  );
  const brands = setup.books.filter((b) => b.companyId);
  const [range, setRange] = usePeriod();
  return (
    <>
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <Segmented
          value={view}
          onChange={(v) => set({ gst: v === 'bills' ? v : undefined })}
          options={[
            { value: 'return', label: 'Return figures' },
            { value: 'bills', label: 'Supplier bills' },
          ]}
        />
        {view === 'bills' ? (
          <PeriodPicker value={range} onChange={setRange} />
        ) : (
          <>
            <Field label="File every">
              <select
                className="input w-auto"
                value={quarterly ? 'quarter' : 'month'}
                onChange={(e) => set({ every: e.target.value === 'quarter' ? 'quarter' : undefined })}
              >
                <option value="month">Month</option>
                <option value="quarter">Quarter</option>
              </select>
            </Field>
            <Field label="Period">
              <select className="input w-auto" value={first} onChange={(e) => set({ month: e.target.value })}>
                {[...new Set([...options, first])].map((m) => (
                  <option key={m} value={m}>
                    {quarterly
                      ? `${monthLabel(m, 'short').split(' ')[0]} to ${monthLabel(shiftMonth(m, 2), 'short')}`
                      : monthLabel(m)}
                  </option>
                ))}
              </select>
            </Field>
          </>
        )}
        {view === 'return' && one?.companyId && (
          <ExcelButton
            report="gst"
            query={{ book: one.id, ...period }}
            name={`gst-${one.name}-${period.from}-to-${period.to}`}
          />
        )}
      </div>
      {view === 'bills' ? (
        <Bills period={range} />
      ) : one?.companyId ? (
        <Return bookId={one.id} period={period} />
      ) : (
        <Card>
          <EmptyState title="Choose a brand">GST is filed separately for each GST number.</EmptyState>
          <div className="flex flex-wrap justify-center gap-2 pb-6">
            {brands.map((b) => (
              <button
                key={b.id}
                type="button"
                className="btn-secondary"
                onClick={() => {
                  set({ books: undefined });
                  setScope(b.companyId!);
                }}
              >
                {b.name}
              </button>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}

function Return({ bookId, period }: { bookId: string; period: { from: string; to: string } }) {
  const { setup } = useBooks();
  const refresh = useRefreshBooks();
  const q = useQuery({
    queryKey: ['books', 'gst', bookId, period],
    queryFn: () => api.accounting.gst({ book: bookId, ...period }),
  });
  const close = useMutation({
    mutationFn: () => api.accounting.closeGst({ book: bookId, ...period }),
    onSuccess: (v) => {
      toast.success(`Saved as ${v.number}`);
      refresh();
    },
  });
  if (q.error) return <ErrorText error={q.error} />;
  if (!q.data) return <Skeleton className="h-96" />;
  const d: GstReport = q.data;
  const w = d.warnings;
  const s = d.standing;
  const over = period.to < setup.today;
  return (
    <>
      {(w.noGstin || w.uninvoiced.count > 0 || w.supplierGstin > 0) && (
        <ul className="mb-5 space-y-1 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {w.noGstin && (
            <li>
              {d.company.name} has no GST number saved. Add it under{' '}
              <Link to="/storefronts" className="underline">
                Storefronts
              </Link>
              .
            </li>
          )}
          {w.uninvoiced.count > 0 && (
            <li>
              {w.uninvoiced.count} {w.uninvoiced.count === 1 ? 'order' : 'orders'} worth {formatInr(w.uninvoiced.total)}{' '}
              {w.uninvoiced.count === 1 ? 'has' : 'have'} no invoice, so{' '}
              {w.uninvoiced.count === 1 ? 'it is' : 'they are'} not in these figures.{' '}
              <Link to="/orders" className="underline">
                Open orders
              </Link>
            </li>
          )}
          {w.supplierGstin > 0 && (
            <li>
              {w.supplierGstin} {w.supplierGstin === 1 ? 'bill claims' : 'bills claim'} credit from a supplier with no
              GST number saved.
            </li>
          )}
        </ul>
      )}
      <Card className="mb-5" title={`GSTR-3B, ${dayLabel(d.from)} to ${dayLabel(d.to)}`}>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th />
                <th className="text-right">Value before tax</th>
                <th className="text-right">CGST</th>
                <th className="text-right">SGST</th>
                <th className="text-right">IGST</th>
              </tr>
            </thead>
            <tbody>
              <HeadRow label="Sales, less credit notes" value={d.outward} />
              <HeadRow label="Credit on purchases and expenses" value={d.credit} />
              <tr>
                <td className="pt-5! font-medium" colSpan={5}>
                  In the books on {dayLabel(d.to)}, with earlier periods not yet recorded as filed
                </td>
              </tr>
              <HeadRow label="Tax to pay" value={s.liability} />
              <HeadRow label="Credit used" value={s.used} />
              <HeadRow label="To pay in cash" value={s.cash} bold />
              <HeadRow label="Credit carried forward" value={s.carried} />
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            {d.closed ? (
              <span className="inline-flex items-center gap-2 text-emerald-800">
                <Lock className="size-4" /> Recorded as filed by {d.closed.createdBy} in{' '}
                <Link className="underline" to={`/accounting?tab=entries&entry=${d.closed.id}`}>
                  {d.closed.number}
                </Link>
              </span>
            ) : s.total > 0 ? (
              <>
                <strong className="font-medium">{formatInr(s.total)}</strong> to pay by challan.
              </>
            ) : (
              'Nothing to pay in cash.'
            )}
          </p>
          {!d.closed && over && d.book.canWrite && (
            <ConfirmButton
              className="btn-secondary"
              confirm="Record as filed"
              disabled={close.isPending}
              onConfirm={() => close.mutate()}
            >
              {close.isPending && <Spinner />} I have filed this return
            </ConfirmButton>
          )}
        </div>
        {!d.closed && over && d.book.canWrite && (
          <p className="mt-2 text-xs text-ink-500">
            This uses up the credit in the books and moves what is left to "GST to pay". Record the challan as an
            expense on that account.
          </p>
        )}
        <ErrorText error={close.error} />
      </Card>

      <Card title="GSTR-1">
        <div className="divide-y divide-ink-100">
          <Section title="B2B: customers with a GST number" count={d.b2b.length}>
            <SalesTable rows={d.b2b} />
          </Section>
          <Section title="B2C large: other states, above ₹1 lakh" count={d.b2cl.length}>
            <SalesTable rows={d.b2cl} />
          </Section>
          <Section title="B2C others, by state and less their credit notes" count={d.b2cs.length}>
            <Table
              head={['Place of supply', 'Rate']}
              rows={d.b2cs.map((r) => ({ key: `${r.place}${r.rate}`, cells: [r.place, `${r.rate}%`], value: r }))}
            />
          </Section>
          <Section title="Credit notes to customers with a GST number" count={d.cdnr.length}>
            <NotesTable rows={d.cdnr} />
          </Section>
          <Section title="Credit notes on large B2C invoices" count={d.cdnur.length}>
            <NotesTable rows={d.cdnur} />
          </Section>
          <Section title="Items by HSN code" count={d.hsn.length}>
            <Table
              head={['HSN', 'Kind', 'Rate', 'Pieces']}
              rows={d.hsn.map((r) => ({
                key: `${r.side}${r.hsn}${r.rate}`,
                cells: [r.hsn, r.side, `${r.rate}%`, r.pieces],
                value: r,
              }))}
            />
          </Section>
          <Section title="Documents issued" count={d.documents.length}>
            <ul className="space-y-1 text-sm">
              {d.documents.map((x) => (
                <li key={x.label}>
                  {x.label}: {x.from} to {x.to}, {x.count} in all
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </Card>

      <Card className="mt-5" title="Purchases and expenses with GST credit">
        {d.inward.length ? (
          <Table
            head={['Date', 'Supplier', 'Bill']}
            rows={d.inward.map((r) => ({
              key: r.id,
              cells: [
                dayLabel(r.date),
                <>
                  {r.supplier || 'No name'}
                  <span className="block text-xs text-ink-500">{r.gstin ?? 'No GST number'}</span>
                </>,
                <>
                  {r.billNumber ?? r.number}
                  <span className="block text-xs text-ink-500">
                    {r.kind} {r.billNumber && r.number}
                  </span>
                </>,
              ],
              value: r,
            }))}
          />
        ) : (
          <EmptyState title="No GST credit in this period">
            Add the GST on supplier bills under "Supplier bills", and on expenses when you enter them.
          </EmptyState>
        )}
        <p className="mt-4 text-xs text-ink-500">
          Compare this list with GSTR-2B on the GST portal before you claim it. These figures are prepared from your
          records; have your accountant check them before filing.
        </p>
      </Card>
    </>
  );
}

function HeadRow({
  label,
  value,
  bold,
}: {
  label: string;
  value: { taxable?: number; cgst: number; sgst: number; igst: number };
  bold?: boolean;
}) {
  return (
    <tr className={bold ? 'bg-ivory font-medium' : undefined}>
      <td>{label}</td>
      <td className="text-right tabular-nums">{value.taxable !== undefined && formatInr(value.taxable)}</td>
      <td className="text-right tabular-nums">{formatInr(value.cgst)}</td>
      <td className="text-right tabular-nums">{formatInr(value.sgst)}</td>
      <td className="text-right tabular-nums">{formatInr(value.igst)}</td>
    </tr>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="py-1">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 py-2.5 text-left text-sm disabled:text-ink-400"
        disabled={!count}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="font-medium">{title}</span>
        <span className="flex items-center gap-2 text-ink-500">
          {count || 'None'}
          {count > 0 && <ChevronDown className={`size-4 transition ${open ? 'rotate-180' : ''}`} />}
        </span>
      </button>
      {open && count > 0 && <div className="pb-4">{children}</div>}
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: { key: string; cells: ReactNode[]; value: GstAmounts }[] }) {
  return (
    <div className="table-wrap">
      <table className="table [&_td]:py-2">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
            {['Before tax', 'CGST', 'SGST', 'IGST', 'Total'].map((h) => (
              <th key={h} className="text-right">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              {r.cells.map((c, i) => (
                <td key={head[i]}>{c}</td>
              ))}
              {(['taxable', 'cgst', 'sgst', 'igst', 'total'] as const).map((k) => (
                <td key={k} className="text-right whitespace-nowrap tabular-nums">
                  {formatInr(r.value[k])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const customer = (r: { customer: string; gstin: string | null }) => (
  <>
    {r.customer}
    {r.gstin && <span className="block font-mono text-xs text-ink-500">{r.gstin}</span>}
  </>
);
const SalesTable = ({ rows }: { rows: GstReport['b2b'] }) => (
  <Table
    head={['Invoice', 'Customer', 'Place of supply', 'Rate']}
    rows={rows.map((r) => ({
      key: r.id,
      cells: [
        <>
          <Link to={`/invoices/${r.id}`} className="font-medium hover:underline">
            {r.number}
          </Link>
          <span className="block text-xs text-ink-500">{dayLabel(r.date)}</span>
        </>,
        customer(r),
        r.place,
        `${r.rate}%`,
      ],
      value: r,
    }))}
  />
);
const NotesTable = ({ rows }: { rows: GstReport['cdnr'] }) => (
  <Table
    head={['Note', 'Customer', 'Invoice', 'Rate']}
    rows={rows.map((r) => ({
      key: r.id,
      cells: [
        <>
          <span className="font-medium">{r.number}</span>
          <span className="block text-xs text-ink-500">{dayLabel(r.date)}</span>
        </>,
        customer(r),
        r.invoice,
        `${r.rate}%`,
      ],
      value: r,
    }))}
  />
);

/** Supplier bills, so the GST on them can be filled in and claimed. */
function Bills({ period }: { period: { from: string; to: string } }) {
  const { book, writable } = useBooks();
  const [editing, setEditing] = useState<SupplierBill | null>(null);
  const bills = useQuery({
    queryKey: ['books', 'bills', book, period],
    queryFn: () => api.accounting.bills({ book, ...period }),
  });
  return (
    <Card>
      <p className="mb-4 text-sm text-ink-600">
        Add the GST printed on each supplier bill to claim it back. The claimed tax stops being part of the stock's
        cost.
      </p>
      <ErrorText error={bills.error} />
      {bills.isPending ? (
        <Skeleton className="h-48" />
      ) : !bills.data?.length ? (
        <EmptyState title="No supplier bills in this period" />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Bill</th>
                <th>Supplier</th>
                <th className="text-right">Total</th>
                <th>GST</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {bills.data.map((b) => (
                <tr key={b.id}>
                  <td className="whitespace-nowrap">{dayLabel(b.date)}</td>
                  <td>
                    <Link to={`/purchases?open=${b.id}`} className="font-medium hover:underline">
                      {b.billNumber ?? b.number}
                    </Link>
                    <span className="block text-xs text-ink-500">
                      {b.billNumber && `${b.number} · `}
                      {b.company ?? 'Central'}
                    </span>
                  </td>
                  <td>
                    {b.supplier?.name ?? 'No vendor'}
                    <span className="block font-mono text-xs text-ink-500">{b.supplier?.gstin}</span>
                  </td>
                  <td className="text-right tabular-nums">{formatInr(b.total)}</td>
                  <td>
                    {b.gst.mode === 'NONE' ? (
                      <Badge tone={b.supplier?.gstin ? 'warn' : 'neutral'}>Not claimed</Badge>
                    ) : (
                      <>
                        <span className="tabular-nums">{formatInr(b.gst.amount)}</span>
                        <span className="block text-xs text-ink-500">
                          {b.gst.rate}% {b.gst.interState && 'IGST'} for {b.gst.company?.name}
                        </span>
                      </>
                    )}
                  </td>
                  <td className="text-right">
                    {writable.length > 0 && (
                      <button type="button" className="btn-secondary h-9" onClick={() => setEditing(b)}>
                        {b.gst.mode === 'NONE' ? 'Add GST' : 'Change'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <BillGstDrawer bill={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function BillGstDrawer({ bill: b, onClose }: { bill: SupplierBill; onClose: () => void }) {
  const { writable, one } = useBooks();
  const refresh = useRefreshBooks();
  const [billNumber, setBillNumber] = useState(b.billNumber ?? '');
  const [companyId, setCompanyId] = useState(b.gst.company?.id ?? b.companyId ?? one?.companyId ?? '');
  const [gst, setGst] = useState<GstDraft>({
    mode: b.gst.mode === 'NONE' ? 'INCLUDED' : b.gst.mode,
    rate: String(b.gst.rate || 3),
    interState: b.gst.interState,
  });
  const rate = gst.mode === 'NONE' ? 0 : Number(gst.rate || 0);
  const tax = gst.mode === 'ADDED' ? (b.subtotal * rate) / 100 : (b.subtotal * rate) / (100 + rate);
  const save = useMutation({
    mutationFn: () =>
      api.accounting.setBillGst(b.id, {
        billNumber: billNumber.trim() || null,
        mode: gst.mode,
        rate,
        interState: gst.interState,
        companyId: companyId || null,
      }),
    onSuccess: () => {
      toast.success('GST saved');
      refresh();
      onClose();
    },
  });
  return (
    <Drawer
      open
      onClose={onClose}
      title={`GST on ${b.number}`}
      subtitle={`${b.supplier?.name ?? 'No vendor'} · items ${formatInr(b.subtotal)}`}
    >
      <form
        className="space-y-5"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Supplier's bill number">
            <input
              className="input"
              value={billNumber}
              maxLength={60}
              onChange={(e) => setBillNumber(e.target.value)}
            />
          </Field>
          {gst.mode !== 'NONE' && (
            <Field label="GST number on the bill" hint="This brand gets the credit">
              <select className="input" required value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
                <option value="">Choose…</option>
                {writable
                  .filter((x) => x.companyId)
                  .map((x) => (
                    <option key={x.id} value={x.companyId!}>
                      {x.name}
                    </option>
                  ))}
              </select>
            </Field>
          )}
        </div>
        <GstFields value={gst} onChange={setGst} />
        {tax > 0 && (
          <p className="text-sm text-ink-600">
            {formatInr(tax)} GST.{' '}
            {gst.mode === 'ADDED'
              ? `The bill total becomes ${formatInr(b.subtotal + tax)}, and what you owe rises with it.`
              : 'The bill total stays the same.'}
          </p>
        )}
        <ErrorText error={save.error} />
        <button type="submit" className="btn-gold" disabled={save.isPending}>
          {save.isPending && <Spinner />} Save
        </button>
      </form>
    </Drawer>
  );
}
