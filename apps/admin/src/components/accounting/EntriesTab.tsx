import { formatInr, type Voucher, type VoucherType } from '@jeweller/api';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Pencil, Plus, ReceiptText, Search, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { dayLabel } from '../../lib/people';
import { useUrlPage } from '../../lib/views';
import { Pager } from '../ListControls';
import { Badge, Card, Drawer, EmptyState, ErrorText, Field, Segmented, Skeleton, Spinner, type Tone } from '../ui';
import {
  AccountSelect,
  ConfirmButton,
  firstOpenDay,
  PeriodPicker,
  useBooks,
  useDebounced,
  useParams,
  usePeriod,
  useRefreshBooks,
} from './books';
import { Money, VOUCHER_LABEL, VoucherDrawer, type VoucherStart } from './VoucherForm';

const PAGE = 50;
const KINDS = [
  { value: 'all', label: 'All' },
  { value: 'MONEY_OUT', label: 'Expenses' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'MONEY_IN', label: 'Money in' },
  { value: 'TRANSFER', label: 'Transfers' },
  { value: 'JOURNAL', label: 'Journals' },
] as const;
type Kind = (typeof KINDS)[number]['value'];
const TONE: Record<VoucherType, Tone> = {
  MONEY_OUT: 'warn',
  MONEY_IN: 'good',
  TRANSFER: 'info',
  JOURNAL: 'neutral',
  OPENING: 'gold',
};

export function EntriesTab() {
  const { book, setup, writable, account, accountName } = useBooks();
  const [params, set] = useParams();
  const [period, setPeriod] = usePeriod();
  const kind = KINDS.find((k) => k.value === params.get('kind'))?.value ?? 'all';
  const [text, setText] = useState('');
  const search = useDebounced(text.trim());
  const [start, setStart] = useState<VoucherStart | null>(null);
  const page = Math.max(1, Number(params.get('page')) || 1);
  const unpaid = kind === 'unpaid';
  const list = useQuery({
    queryKey: ['books', 'vouchers', book, kind, period, search, page],
    queryFn: () =>
      api.accounting.vouchers({
        book,
        search: search || undefined,
        page,
        pageSize: PAGE,
        ...(unpaid ? { unpaid: true } : { type: kind === 'all' ? undefined : kind, ...period }),
      }),
    placeholderData: (p) => p,
  });
  const { pages, setPage } = useUrlPage(list.data?.total, PAGE);
  const open = params.get('entry');
  const add = (type: VoucherType) => setStart({ type, types: ['MONEY_OUT', 'MONEY_IN', 'TRANSFER', 'JOURNAL'] });

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="-mx-4 max-w-[100vw] flex-1 overflow-x-auto px-4 [&_button]:whitespace-nowrap sm:mx-0 sm:px-0">
          <Segmented<Kind>
            value={kind}
            options={[...KINDS]}
            onChange={(k) => set({ kind: k === 'all' ? undefined : k })}
          />
        </div>
        {writable.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => add('MONEY_IN')}>
              <ArrowDownLeft className="size-4" /> Money in
            </button>
            <button type="button" className="btn-secondary" onClick={() => add('TRANSFER')}>
              <ArrowLeftRight className="size-4" /> Transfer
            </button>
            <button type="button" className="btn-gold" onClick={() => add('MONEY_OUT')}>
              <Plus className="size-4" /> Add expense
            </button>
          </div>
        )}
      </div>
      <Card>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          {unpaid ? (
            <p className="text-sm text-ink-500">Expenses entered but not paid in full, from any date.</p>
          ) : (
            <PeriodPicker value={period} onChange={setPeriod} />
          )}
          <label className="relative block w-full sm:w-64">
            <Search className="absolute top-3 left-3 size-4 text-ink-400" />
            <input
              className="input pl-9"
              placeholder="Number, supplier, note"
              aria-label="Search entries"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
        </div>
        <ErrorText error={list.error} />
        {list.isPending ? (
          <Skeleton className="h-64" />
        ) : !list.data?.items.length ? (
          <EmptyState
            icon={<ReceiptText className="size-5" />}
            title={unpaid ? 'Nothing left to pay' : 'No entries here'}
          >
            {unpaid
              ? 'Expenses saved as "Not paid yet" show here until they are settled.'
              : 'Orders, purchases and payroll are in the books by themselves. Add rent, courier and other costs here.'}
          </EmptyState>
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Entry</th>
                    <th>Account</th>
                    {setup.books.length > 1 && !book && <th>Books</th>}
                    <th className="text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.items.map((v) => (
                    <tr key={v.id} className="clickable" onClick={() => set({ entry: v.id })}>
                      <td className="whitespace-nowrap">{dayLabel(v.date)}</td>
                      <td>
                        <p className="font-medium">{describe(v, accountName)}</p>
                        <button
                          type="button"
                          className="mt-0.5 text-xs text-ink-500 hover:underline"
                          onClick={(e) => {
                            e.stopPropagation();
                            set({ entry: v.id });
                          }}
                        >
                          {v.number}
                          {v.reference && ` · ${v.reference}`}
                        </button>
                      </td>
                      <td className="text-ink-500">
                        {v.type === 'TRANSFER'
                          ? `${accountName(v.accountId)} to ${accountName(v.data.toAccountId)}`
                          : account(v.accountId)?.name}
                        {v.type === 'MONEY_OUT' && !v.accountId && (
                          <Badge tone={v.due > 0 ? 'bad' : 'good'}>
                            {v.due > 0 ? `${formatInr(v.due)} unpaid` : 'Paid'}
                          </Badge>
                        )}
                      </td>
                      {setup.books.length > 1 && !book && <td className="text-ink-500">{v.book.name}</td>}
                      <td className="text-right">
                        <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap tabular-nums">
                          {v.type === 'MONEY_IN' && (
                            <ArrowDownLeft className="size-4 text-emerald-600" aria-label="In" />
                          )}
                          {v.type === 'MONEY_OUT' && (
                            <ArrowUpRight className="size-4 text-amber-600" aria-label="Out" />
                          )}
                          {formatInr(unpaid ? v.due : v.amount)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {kind !== 'all' && (
                  <tfoot>
                    <tr className="font-medium">
                      <td colSpan={setup.books.length > 1 && !book ? 4 : 3}>Total of {list.data.total}</td>
                      <td className="text-right tabular-nums">{formatInr(list.data.amount)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            <Pager page={page} pages={pages} total={list.data.total} onPage={setPage} />
          </>
        )}
      </Card>
      <VoucherDrawer start={start} onClose={() => setStart(null)} />
      <EntryDrawer
        id={start ? null : open}
        onClose={() => set({ entry: undefined })}
        onOpen={(id) => set({ entry: id })}
        onEdit={(v) => {
          set({ entry: undefined });
          setStart({ type: v.type, edit: v });
        }}
      />
    </>
  );
}

function describe(v: Voucher, name: (id: string) => string) {
  if (v.notes) return v.notes;
  if (v.type === 'TRANSFER' || v.type === 'OPENING') return VOUCHER_LABEL[v.type];
  const what = [...new Set(v.data.lines?.map((l) => name(l.accountId)))].slice(0, 3).join(', ');
  return v.party ? `${what}: ${v.party.name}` : what;
}

/** One entry with its payments, and what can be done with it. */
export function EntryDrawer({
  id,
  onClose,
  onOpen,
  onEdit,
}: {
  id: string | null;
  onClose: () => void;
  onOpen: (id: string) => void;
  onEdit: (v: Voucher) => void;
}) {
  const { setup, accountName } = useBooks();
  const refresh = useRefreshBooks();
  const entry = useQuery({
    queryKey: ['books', 'voucher', id],
    queryFn: () => api.accounting.voucher(id!),
    enabled: !!id,
  });
  const v = entry.data;
  const remove = useMutation({
    mutationFn: () => api.accounting.removeVoucher(id!),
    onSuccess: () => {
      toast.success(`${v?.number} deleted`);
      onClose();
      refresh();
    },
  });
  if (!id) return null;
  const book = setup.books.find((b) => b.id === v?.book.id);
  const linked = !!v && !!(v.settlesId || v.saleId || v.data.gstPeriod);
  const signed = v?.type === 'JOURNAL' || v?.type === 'OPENING';
  const gst = v?.data.gst;
  return (
    <Drawer
      open
      onClose={onClose}
      title={v?.number ?? 'Entry'}
      subtitle={v && `${VOUCHER_LABEL[v.type]} · ${v.book.name} · ${dayLabel(v.date)} · by ${v.createdBy}`}
      footer={
        v &&
        book?.canWrite && (
          <div className="flex flex-wrap justify-between gap-2">
            <ConfirmButton
              confirm={`Delete ${v.number}`}
              disabled={remove.isPending || v.payments.length > 0}
              onConfirm={() => remove.mutate()}
            >
              <Trash2 className="size-4" /> Delete
            </ConfirmButton>
            {!linked && (
              <button type="button" className="btn-secondary" onClick={() => onEdit(v)}>
                <Pencil className="size-4" /> Change
              </button>
            )}
          </div>
        )
      }
    >
      <ErrorText error={entry.error ?? remove.error} />
      {!v ? (
        entry.isPending && <Skeleton className="h-48" />
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display text-3xl tabular-nums">{formatInr(v.amount)}</span>
            <Badge tone={TONE[v.type]}>{VOUCHER_LABEL[v.type]}</Badge>
            {v.due > 0 && <Badge tone="bad">{formatInr(v.due)} unpaid</Badge>}
          </div>
          {v.notes && <p className="text-sm">{v.notes}</p>}
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            {(
              [
                [v.type === 'MONEY_IN' ? 'Received in' : 'Paid from', accountName(v.accountId)],
                ['Moved to', accountName(v.data.toAccountId)],
                ['Charge', v.data.fee ? formatInr(v.data.fee) : ''],
                ['Name', v.party?.name],
                ['Reference', v.reference],
                [
                  'GST',
                  gst && gst.mode !== 'NONE'
                    ? `${gst.rate}% ${gst.interState ? 'IGST' : 'CGST and SGST'}, ${gst.mode === 'ADDED' ? 'added' : 'included'}`
                    : '',
                ],
              ] as const
            )
              .filter(([, value]) => value)
              .map(([k, value]) => (
                <div key={k}>
                  <dt className="text-xs text-ink-500">{k}</dt>
                  <dd className="font-medium">{value}</dd>
                </div>
              ))}
          </dl>
          {!!v.data.lines?.length && (
            <ul className="divide-y divide-ink-100 rounded-xl bg-white ring-1 ring-ink-100">
              {v.data.lines.map((l, i) => (
                <li key={`${l.accountId}${i}`} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
                  <span>
                    {accountName(l.accountId)}
                    {l.memo && <span className="block text-xs text-ink-500">{l.memo}</span>}
                  </span>
                  <span className="whitespace-nowrap tabular-nums">
                    {formatInr(Math.abs(l.amount))}
                    {signed && <span className="text-ink-500">{l.amount > 0 ? ' debit' : ' credit'}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {v.settlesId && (
            <button type="button" className="btn-ghost -ml-3" onClick={() => onOpen(v.settlesId!)}>
              Open the expense this paid
            </button>
          )}
          {v.payments.length > 0 && (
            <div>
              <p className="label">Payments</p>
              <ul className="divide-y divide-ink-100 rounded-xl bg-white ring-1 ring-ink-100">
                {v.payments.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="flex w-full justify-between gap-4 px-4 py-2.5 text-left text-sm hover:bg-gold-50/60"
                      onClick={() => onOpen(p.id)}
                    >
                      <span>
                        {dayLabel(p.date)}
                        <span className="text-ink-500">
                          {' '}
                          · {p.number}
                          {p.reference && ` · ${p.reference}`}
                        </span>
                      </span>
                      <span className="tabular-nums">{formatInr(p.amount)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {v.due > 0 && book?.canWrite && <PayExpense key={v.due} voucher={v} />}
        </div>
      )}
    </Drawer>
  );
}

function PayExpense({ voucher: v }: { voucher: Voucher }) {
  const { setup } = useBooks();
  const refresh = useRefreshBooks();
  const [accountId, setAccountId] = useState('');
  const [amount, setAmount] = useState(String(v.due));
  const [date, setDate] = useState(setup.today);
  const [reference, setReference] = useState('');
  const pay = useMutation({
    mutationFn: () =>
      api.accounting.payVoucher(v.id, {
        accountId,
        amount: Number(amount),
        date,
        reference: reference.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Payment saved');
      refresh();
    },
  });
  return (
    <form
      className="rounded-xl border border-gold-200 bg-gold-50/50 p-4"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        pay.mutate();
      }}
    >
      <p className="mb-3 text-sm font-medium">Record the payment</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Paid from">
          <AccountSelect use="money" bookId={v.book.id} value={accountId} onChange={setAccountId} />
        </Field>
        <Field label="Amount (₹)">
          <Money value={amount} onChange={setAmount} max={v.due} required />
        </Field>
        <Field label="Date">
          <input
            type="date"
            className="input"
            required
            value={date}
            min={firstOpenDay(setup.books.find((b) => b.id === v.book.id))}
            max={setup.today}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
        <Field label="Reference">
          <input className="input" value={reference} maxLength={100} onChange={(e) => setReference(e.target.value)} />
        </Field>
      </div>
      <ErrorText error={pay.error} />
      <button type="submit" className="btn-primary mt-3" disabled={pay.isPending}>
        {pay.isPending && <Spinner />} Save payment
      </button>
    </form>
  );
}
