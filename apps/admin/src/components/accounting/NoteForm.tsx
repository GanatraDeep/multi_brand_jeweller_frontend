import { formatInr, type NoteDocument, type NoteKind } from '@jeweller/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { dayLabel } from '../../lib/people';
import { Drawer, ErrorText, Field, Skeleton, Spinner } from '../ui';
import { firstOpenDay, useBooks, useDebounced, useRefreshBooks } from './books';
import { Money } from './VoucherForm';

/** Raises a credit note on an order or a debit note on a purchase. */
export function NoteDrawer({
  kind,
  documentId,
  onPick,
  onClose,
}: {
  kind: NoteKind;
  documentId: string | null;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const doc = useQuery({
    queryKey: ['books', 'note-document', kind, documentId],
    queryFn: () => api.accounting.noteDocument(kind, documentId!),
    enabled: !!documentId,
  });
  const d = doc.data;
  const credit = kind === 'CREDIT';
  return (
    <Drawer
      open
      onClose={onClose}
      wide
      title={`New ${credit ? 'credit' : 'debit'} note`}
      subtitle={
        d
          ? `${credit ? 'Order' : 'Purchase'} ${d.number} · ${d.party} · ${dayLabel(d.date)}`
          : `Find the ${credit ? 'order' : 'purchase'} it is for`
      }
    >
      <ErrorText error={doc.error} />
      {!documentId ? (
        <Find kind={kind} onPick={onPick} />
      ) : !d ? (
        doc.isPending && <Skeleton className="h-64" />
      ) : credit && (d.cancelled || !d.invoice) ? (
        <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {d.cancelled
            ? 'This order is cancelled, so the books have already reversed it.'
            : 'This order has no invoice yet. Raise the invoice first, or cancel the order if everything comes back.'}{' '}
          <Link to={`/orders?open=${d.id}`} className="font-medium underline">
            Open the order
          </Link>
        </p>
      ) : (
        <Form doc={d} onClose={onClose} />
      )}
    </Drawer>
  );
}

function Find({ kind, onPick }: { kind: NoteKind; onPick: (id: string) => void }) {
  const [text, setText] = useState('');
  const search = useDebounced(text.trim());
  const found = useQuery({
    queryKey: ['books', 'note-find', kind, search],
    queryFn: async () => {
      const q = { search: search || undefined, pageSize: 15 };
      if (kind === 'CREDIT')
        return (await api.sales.list(q)).items.map((s) => ({
          id: s.id,
          number: s.number,
          name: s.customer?.name ?? 'Walk-in customer',
          date: s.saleDate,
          total: s.total,
        }));
      return (await api.purchases.list(q)).items.map((p) => ({
        id: p.id,
        number: p.number,
        name: p.supplier?.name ?? 'No vendor',
        date: p.purchaseDate,
        total: p.total,
      }));
    },
    placeholderData: (p) => p,
  });
  return (
    <>
      <label className="relative mb-3 block">
        <Search className="absolute top-3 left-3 size-4 text-ink-400" />
        <input
          className="input pl-9"
          placeholder={kind === 'CREDIT' ? 'Order number or customer' : 'Purchase number or supplier'}
          aria-label="Search"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <ErrorText error={found.error} />
      {found.isPending && <Skeleton className="h-48" />}
      <ul className="divide-y divide-ink-100 rounded-xl bg-white ring-1 ring-ink-100 empty:hidden">
        {found.data?.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left text-sm hover:bg-gold-50/60"
              onClick={() => onPick(r.id)}
            >
              <span>
                <span className="font-medium">{r.number}</span>
                <span className="block text-xs text-ink-500">
                  {r.name} · {formatDate(r.date)}
                </span>
              </span>
              <span className="tabular-nums">{formatInr(r.total)}</span>
            </button>
          </li>
        ))}
      </ul>
      {found.data?.length === 0 && <p className="py-8 text-center text-sm text-ink-500">Nothing found</p>}
    </>
  );
}

const round = (n: number) => Math.round(n * 100) / 100;

function Form({ doc: d, onClose }: { doc: NoteDocument; onClose: () => void }) {
  const { setup } = useBooks();
  const refresh = useRefreshBooks();
  const credit = d.kind === 'CREDIT';
  const [qty, setQty] = useState<Record<string, string>>({});
  const [damaged, setDamaged] = useState<Record<string, boolean>>({});
  const [other, setOther] = useState('');
  const [reason, setReason] = useState('');
  const [date, setDate] = useState(setup.today);
  const items = d.lines
    .map((l) => ({ l, n: Number(qty[l.id] || 0) }))
    .filter(({ n }) => n > 0)
    .map(({ l, n }) => ({ l, n, value: n === l.left ? l.amountLeft : round((l.amount * n) / l.quantity) }));
  const total = round(items.reduce((t, i) => t + i.value, 0) + Number(other || 0));
  const left = round(d.total - d.noted);
  const due = Math.max(0, round(d.total - d.paid));
  const applied = Math.min(total, due);
  const book = setup.books.find((b) => (d.companyId ? b.companyId === d.companyId : b.key === 'central'));
  const save = useMutation({
    mutationFn: () =>
      api.accounting.createNote({
        kind: d.kind,
        documentId: d.id,
        date,
        reason: reason.trim(),
        items: items.map((i) => ({ itemId: i.l.id, quantity: i.n, restock: !damaged[i.l.id] })),
        otherAmount: Number(other || 0),
      }),
    onSuccess: (n) => {
      toast.success(`${credit ? 'Credit' : 'Debit'} note ${n.number} saved`);
      refresh();
      onClose();
    },
  });
  return (
    <form
      className="space-y-5"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <div className="table-wrap rounded-xl bg-white ring-1 ring-ink-100">
        <table className="table">
          <thead>
            <tr>
              <th>Item</th>
              <th className="text-right">{credit ? 'Sold' : 'Bought'}</th>
              <th className="w-28 text-right">Going back</th>
              <th>Stock</th>
              <th className="text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {d.lines.map((l) => (
              <tr key={l.id}>
                <td>
                  <p className="font-medium">{l.name}</p>
                  <p className="font-mono text-xs text-ink-400">{l.sku}</p>
                </td>
                <td className="text-right tabular-nums">
                  {l.quantity}
                  {l.left < l.quantity && <span className="block text-xs text-ink-500">{l.left} left</span>}
                </td>
                <td>
                  <input
                    className="input text-right"
                    type="number"
                    min="0"
                    max={l.left}
                    step="1"
                    disabled={!l.left}
                    placeholder="0"
                    aria-label={`Pieces of ${l.sku} going back`}
                    value={qty[l.id] ?? ''}
                    onChange={(e) => setQty((q) => ({ ...q, [l.id]: e.target.value }))}
                  />
                </td>
                <td>
                  <label className="flex items-center gap-2 text-xs whitespace-nowrap">
                    <input
                      type="checkbox"
                      className="size-4 accent-gold-500"
                      checked={!damaged[l.id]}
                      onChange={(e) => setDamaged((x) => ({ ...x, [l.id]: !e.target.checked }))}
                    />
                    {credit ? 'Back in stock' : 'Out of stock'}
                  </label>
                </td>
                <td className="text-right tabular-nums">{formatInr(items.find((i) => i.l.id === l.id)?.value ?? 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          label="Other amount off (₹)"
          hint={credit ? 'Delivery charge or a price cut, with tax' : 'A price correction, with tax'}
        >
          <Money value={other} onChange={setOther} max={left} />
        </Field>
        <Field label="Date">
          <input
            type="date"
            className="input"
            required
            value={date}
            min={[d.date, firstOpenDay(book)].filter(Boolean).sort().at(-1)}
            max={setup.today}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Field label="Reason">
          <input
            className="input"
            required
            maxLength={300}
            value={reason}
            placeholder={credit ? 'Stone fell out' : 'Wrong size sent'}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
      </div>
      {total > 0 && (
        <div className="rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-ink-100">
          <p className="flex justify-between font-medium">
            {credit ? 'Credit' : 'Debit'} note total <span className="tabular-nums">{formatInr(total)}</span>
          </p>
          <p className="mt-1 text-ink-600">
            {applied > 0 && `${formatInr(applied)} comes off what is still due. `}
            {total > applied &&
              (credit
                ? `${formatInr(round(total - applied))} was already paid and goes on the list of refunds.`
                : `${formatInr(round(total - applied))} was already paid, so the supplier owes it back.`)}
          </p>
        </div>
      )}
      <ErrorText error={save.error} />
      <div className="flex flex-wrap items-center justify-end gap-3">
        <p className="flex-1 text-xs text-ink-500">A saved note cannot be changed or deleted.</p>
        <button type="button" className="btn-secondary" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn-gold" disabled={save.isPending || total <= 0 || total > left}>
          {save.isPending && <Spinner />} Save {credit ? 'credit' : 'debit'} note
        </button>
      </div>
    </form>
  );
}
