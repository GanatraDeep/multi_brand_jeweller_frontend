import { type AccountingNote, formatInr, type NoteKind, type RefundDue } from '@jeweller/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { FileMinus, Plus, Printer, Search } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { dayLabel } from '../../lib/people';
import { useUrlPage } from '../../lib/views';
import { Pager } from '../ListControls';
import { Badge, Card, Drawer, EmptyState, ErrorText, Field, Segmented, Skeleton, Spinner } from '../ui';
import { AccountSelect, firstOpenDay, useBooks, useDebounced, useParams, useRefreshBooks } from './books';
import { NoteDrawer } from './NoteForm';
import { Money } from './VoucherForm';

const PAGE = 50;

export function NotesTab() {
  const { book, setup, writable } = useBooks();
  const [params, set] = useParams();
  const kind: NoteKind = params.get('kind') === 'DEBIT' ? 'DEBIT' : 'CREDIT';
  const [text, setText] = useState('');
  const search = useDebounced(text.trim());
  const page = Math.max(1, Number(params.get('page')) || 1);
  const list = useQuery({
    queryKey: ['books', 'notes', book, kind, search, page],
    queryFn: () => api.accounting.notes({ book, kind, search: search || undefined, page, pageSize: PAGE }),
    placeholderData: (p) => p,
  });
  const { pages, setPage } = useUrlPage(list.data?.total, PAGE);
  const refunds = useQuery({ queryKey: ['books', 'refunds', book], queryFn: () => api.accounting.refunds(book) });
  const [refunding, setRefunding] = useState<RefundDue | null>(null);
  const making = params.get('new') === 'CREDIT' ? 'CREDIT' : params.get('new') === 'DEBIT' ? 'DEBIT' : null;
  const credit = kind === 'CREDIT';
  const canPay = (r: RefundDue) => writable.some((b) => b.id === r.bookId);

  return (
    <>
      <ErrorText error={refunds.error} />
      {!!refunds.data?.length && (
        <Card className="mb-5" title="Money to give back to customers">
          <ul className="divide-y divide-ink-100">
            {refunds.data.map((r) => (
              <li key={r.saleId} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm">
                <span className="min-w-40 flex-1">
                  <span className="font-medium">{r.customer}</span>
                  <span className="block text-xs text-ink-500">
                    Order {r.number}
                    {r.cancelled ? ', cancelled' : ', returned'}
                    {r.phone && ` · ${r.phone}`}
                  </span>
                </span>
                <span className="font-medium tabular-nums">{formatInr(r.amount)}</span>
                {canPay(r) && (
                  <button type="button" className="btn-secondary h-9" onClick={() => setRefunding(r)}>
                    Record refund
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={kind}
          onChange={(k) => set({ kind: k === 'DEBIT' ? k : undefined })}
          options={[
            { value: 'CREDIT', label: 'Credit notes' },
            { value: 'DEBIT', label: 'Debit notes' },
          ]}
        />
        {writable.length > 0 && (
          <button type="button" className="btn-gold" onClick={() => set({ new: kind })}>
            <Plus className="size-4" /> New {credit ? 'credit' : 'debit'} note
          </button>
        )}
      </div>
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-500">
            {credit
              ? 'Given to a customer who returns goods or gets money off after the invoice.'
              : 'Sent to a supplier when goods go back or a bill was too high.'}
          </p>
          <label className="relative block w-full sm:w-64">
            <Search className="absolute top-3 left-3 size-4 text-ink-400" />
            <input
              className="input pl-9"
              placeholder="Number, name or reason"
              aria-label="Search notes"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
        </div>
        <ErrorText error={list.error} />
        {list.isPending ? (
          <Skeleton className="h-48" />
        ) : !list.data?.items.length ? (
          <EmptyState icon={<FileMinus className="size-5" />} title={`No ${credit ? 'credit' : 'debit'} notes`} />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Note</th>
                    <th>{credit ? 'Customer' : 'Supplier'}</th>
                    <th>Reason</th>
                    <th className="text-right">Tax</th>
                    <th className="text-right">Total</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((n) => (
                    <tr key={n.id}>
                      <td className="whitespace-nowrap">{dayLabel(n.date)}</td>
                      <td>
                        <p className="font-medium whitespace-nowrap">{n.number}</p>
                        <p className="text-xs whitespace-nowrap text-ink-500">
                          {credit ? 'for' : 'on'} {n.document.invoice ?? n.document.number}
                          {setup.books.length > 1 && !book && ` · ${n.book.name}`}
                        </p>
                      </td>
                      <td>{n.party}</td>
                      <td>
                        {n.reason} {n.isCancellation && <Badge tone="bad">Cancelled order</Badge>}
                      </td>
                      <td className="text-right tabular-nums">{formatInr(taxOf(n))}</td>
                      <td className="text-right font-medium tabular-nums">{formatInr(n.total)}</td>
                      <td className="text-right">
                        <Link
                          to={`/print/note/${n.id}`}
                          target="_blank"
                          className="btn-ghost size-9 px-0"
                          aria-label={`Print ${n.number}`}
                        >
                          <Printer className="size-4" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={page} pages={pages} total={list.data.total} onPage={setPage} />
          </>
        )}
      </Card>
      {making && (
        <NoteDrawer
          kind={making}
          documentId={params.get('doc')}
          onPick={(id) => set({ doc: id })}
          onClose={() => set({ new: undefined, doc: undefined })}
        />
      )}
      {refunding && <RefundDrawer refund={refunding} onClose={() => setRefunding(null)} />}
    </>
  );
}

export const taxOf = (n: AccountingNote) => n.cgst + n.sgst + n.igst + n.otherTax;

function RefundDrawer({ refund: r, onClose }: { refund: RefundDue; onClose: () => void }) {
  const { setup } = useBooks();
  const refresh = useRefreshBooks();
  const [accountId, setAccountId] = useState('');
  const [amount, setAmount] = useState(String(r.amount));
  const [date, setDate] = useState(setup.today);
  const [reference, setReference] = useState('');
  const pay = useMutation({
    mutationFn: () =>
      api.accounting.refund({
        saleId: r.saleId,
        accountId,
        amount: Number(amount),
        date,
        reference: reference.trim() || undefined,
      }),
    onSuccess: (v) => {
      toast.success(`Refund saved as ${v.number}`);
      refresh();
      onClose();
    },
  });
  return (
    <Drawer
      open
      onClose={onClose}
      title={`Refund for order ${r.number}`}
      subtitle={`${r.customer} is owed ${formatInr(r.amount)}. This records the refund; send the money yourself.`}
    >
      <form
        className="space-y-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          pay.mutate();
        }}
      >
        <Field label="Paid from">
          <AccountSelect use="money" bookId={r.bookId} value={accountId} onChange={setAccountId} />
        </Field>
        <Field label="Amount (₹)">
          <Money value={amount} onChange={setAmount} max={r.amount} required />
        </Field>
        <Field label="Date">
          <input
            type="date"
            className="input"
            required
            value={date}
            min={firstOpenDay(setup.books.find((b) => b.id === r.bookId))}
            max={setup.today}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Field label="Reference">
          <input
            className="input"
            value={reference}
            maxLength={100}
            placeholder="UTR or Razorpay refund id"
            onChange={(e) => setReference(e.target.value)}
          />
        </Field>
        <ErrorText error={pay.error} />
        <button type="submit" className="btn-gold" disabled={pay.isPending}>
          {pay.isPending && <Spinner />} Save refund
        </button>
      </form>
    </Drawer>
  );
}
