import { formatInr, type GstMode, type Voucher, type VoucherInput, type VoucherType } from '@jeweller/api';
import { useMutation } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../../lib/api';
import { cx, Drawer, ErrorText, Field, Segmented, Spinner } from '../ui';
import {
  AccountSelect,
  firstOpenDay,
  noParty,
  PARTY_LABEL,
  PARTY_OF,
  type PartyDraft,
  PartyPicker,
  shortName,
  useBooks,
  useRefreshBooks,
} from './books';

export const VOUCHER_LABEL: Record<VoucherType, string> = {
  MONEY_OUT: 'Expense',
  MONEY_IN: 'Money in',
  TRANSFER: 'Transfer',
  JOURNAL: 'Journal entry',
  OPENING: 'Opening balances',
};
const HELP: Record<VoucherType, string> = {
  MONEY_OUT: 'Rent, courier, packing, tax payments and anything else you pay for. Stock bills belong in Purchases.',
  MONEY_IN: 'Interest, loans, capital you put in. Money from customers is recorded on their order.',
  TRANSFER: 'Cash put in the bank, a Razorpay payout, or money moved from one brand to another.',
  JOURNAL: 'Moves amounts between accounts without cash, such as depreciation. Debits and credits must be equal.',
  OPENING:
    'What each account held on the day before your first order here. Leave out stock, customer dues and supplier dues: the software works those out.',
};

/** What a new entry starts from, e.g. a line of the bank statement. */
export interface VoucherStart {
  type: VoucherType;
  bookId?: string;
  accountId?: string;
  toAccountId?: string;
  amount?: number;
  date?: string;
  notes?: string;
  reference?: string;
  bankLineId?: string;
  /** Kinds the person may switch to. */
  types?: VoucherType[];
  edit?: Voucher;
}

interface Row {
  key: number;
  accountId: string;
  amount: string;
  credit: string;
  memo: string;
  party: PartyDraft;
}
let keys = 0;
const newRow = (patch: Partial<Row> = {}): Row => ({
  key: keys++,
  accountId: '',
  amount: '',
  credit: '',
  memo: '',
  party: noParty,
  ...patch,
});
const round = (n: number) => Math.round(n * 100) / 100;
const total = (rows: Row[], side: 'amount' | 'credit' = 'amount') =>
  round(rows.reduce((t, r) => t + Number(r[side] || 0), 0));

export function VoucherDrawer({ start, onClose }: { start: VoucherStart | null; onClose: () => void }) {
  const [type, setType] = useState<VoucherType | null>(null);
  const close = () => {
    setType(null);
    onClose();
  };
  if (!start) return null;
  const kind = type ?? start.type;
  return (
    <Drawer
      open
      onClose={close}
      wide
      title={start.edit ? `Change ${start.edit.number}` : `New ${VOUCHER_LABEL[kind].toLowerCase()}`}
      subtitle={HELP[kind]}
    >
      {!start.edit && start.types && start.types.length > 1 && (
        <div className="mb-5 overflow-x-auto">
          <Segmented
            value={kind}
            onChange={setType}
            options={start.types.map((t) => ({ value: t, label: VOUCHER_LABEL[t] }))}
          />
        </div>
      )}
      <Form key={kind} type={kind} start={start} onDone={close} />
    </Drawer>
  );
}

function Form({ type, start, onDone }: { type: VoucherType; start: VoucherStart; onDone: () => void }) {
  const { setup, one, writable, account } = useBooks();
  const refresh = useRefreshBooks();
  const old = start.edit;
  const manual = type === 'JOURNAL' || type === 'OPENING';
  const [bookId, setBookId] = useState(
    old?.book.id ??
      start.bookId ??
      account(start.accountId)?.bookId ??
      (one?.canWrite ? one.id : writable.length === 1 ? writable[0].id : ''),
  );
  const [date, setDate] = useState(old?.date ?? start.date ?? setup.today);
  const [accountId, setAccountId] = useState(old ? (old.accountId ?? '') : (start.accountId ?? ''));
  const [toAccountId, setToAccountId] = useState(old?.data.toAccountId ?? start.toAccountId ?? '');
  const [amount, setAmount] = useState(String(old?.amount ?? start.amount ?? ''));
  const [fee, setFee] = useState(old?.data.fee ? String(old.data.fee) : '');
  const [reference, setReference] = useState(old?.reference ?? start.reference ?? '');
  const [notes, setNotes] = useState(old?.notes ?? start.notes ?? '');
  const [who, setWho] = useState<PartyDraft>(
    old?.party ? { party: { type: old.party.type, id: old.party.id }, name: old.party.name } : noParty,
  );
  const [gst, setGst] = useState({
    mode: old?.data.gst?.mode ?? ('NONE' as GstMode),
    rate: String(old?.data.gst?.rate || 18),
    interState: old?.data.gst?.interState ?? false,
  });
  const [rows, setRows] = useState<Row[]>(() =>
    old?.data.lines?.length
      ? old.data.lines.map((l) =>
          newRow({
            accountId: l.accountId,
            amount: !manual || l.amount > 0 ? String(l.amount) : '',
            credit: manual && l.amount < 0 ? String(-l.amount) : '',
            memo: l.memo ?? '',
            party: l.party ? { party: { type: l.party.type, id: l.party.id }, name: l.party.name ?? '' } : noParty,
          }),
        )
      : manual
        ? [newRow(), newRow()]
        : [newRow({ amount: start.amount ? String(start.amount) : '' })],
  );
  const setRow = (key: number, patch: Partial<Row>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const books = one?.canWrite && !old ? [one] : writable;
  const book = setup.books.find((b) => b.id === bookId);
  // A transfer belongs to the books its money leaves from.
  const from = type === 'TRANSFER' ? setup.books.find((b) => b.id === account(accountId)?.bookId) : book;
  // Advances are kept per staff member; other expenses may name the supplier.
  const partyType =
    rows.map((r) => PARTY_OF[account(r.accountId)?.key ?? '']).find(Boolean) ??
    (type === 'MONEY_OUT' ? 'SUPPLIER' : null);
  const typed = total(rows);
  const rate = gst.mode === 'NONE' ? 0 : Number(gst.rate || 0);
  const tax = round(gst.mode === 'ADDED' ? (typed * rate) / 100 : (typed * rate) / (100 + rate));
  const off = round(typed - total(rows, 'credit'));

  const save = useMutation({
    mutationFn: () => {
      const common = {
        book: from?.id ?? '',
        date,
        reference: reference.trim() || undefined,
        notes: notes.trim() || undefined,
        bankLineId: start.bankLineId,
      };
      const lines = rows
        .filter((r) => r.accountId && Number(r.amount || 0))
        .map((r) => ({ accountId: r.accountId, amount: Number(r.amount), memo: r.memo.trim() || undefined }));
      const party = partyType && who.party?.type === partyType ? who.party : null;
      const body: VoucherInput =
        type === 'MONEY_OUT'
          ? {
              ...common,
              type,
              accountId: accountId || null,
              lines,
              party,
              supplierName: partyType === 'SUPPLIER' && !party ? who.name.trim() || undefined : undefined,
              gst: { mode: gst.mode, rate, interState: gst.interState },
            }
          : type === 'MONEY_IN'
            ? { ...common, type, accountId, lines, party }
            : type === 'TRANSFER'
              ? { ...common, type, accountId, toAccountId, amount: Number(amount), fee: Number(fee || 0) }
              : {
                  ...common,
                  type,
                  lines: rows
                    .filter((r) => r.accountId && (Number(r.amount || 0) || Number(r.credit || 0)))
                    .map((r) => ({
                      accountId: r.accountId,
                      amount: round(Number(r.amount || 0) - Number(r.credit || 0)),
                      memo: r.memo.trim() || undefined,
                      party: r.party.party,
                    })),
                };
      return old ? api.accounting.updateVoucher(old.id, body) : api.accounting.createVoucher(body);
    },
    onSuccess: (v) => {
      toast.success(`${v.number} saved`);
      refresh();
      onDone();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  const fixed = !!start.bankLineId;

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {type !== 'TRANSFER' && (
          <Field label="Books of">
            <select
              className="input"
              value={bookId}
              required
              disabled={!!old || fixed}
              onChange={(e) => {
                setBookId(e.target.value);
                setAccountId('');
              }}
            >
              <option value="">Choose…</option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {shortName(b)}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Date">
          <input
            type="date"
            className="input"
            value={date}
            required
            min={firstOpenDay(from)}
            max={setup.today}
            onChange={(e) => setDate(e.target.value)}
          />
        </Field>
      </div>

      {type === 'TRANSFER' && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="From">
              <AccountSelect use="money" value={accountId} onChange={setAccountId} />
            </Field>
            <Field label="To">
              <AccountSelect use="money" value={toAccountId} onChange={setToAccountId} />
            </Field>
            <Field label="Amount that left (₹)">
              <Money value={amount} onChange={setAmount} required />
            </Field>
            <Field label="Charge kept on the way (₹)" hint="For example Razorpay's fee">
              <Money value={fee} onChange={setFee} />
            </Field>
          </div>
          {Number(fee) > 0 && Number(amount) > 0 && (
            <p className="text-sm text-ink-500">
              {formatInr(Number(amount) - Number(fee))} arrives and {formatInr(fee)} is a payment gateway charge.
            </p>
          )}
        </>
      )}

      {(type === 'MONEY_OUT' || type === 'MONEY_IN') && (
        <>
          <div>
            <p className="label">{type === 'MONEY_OUT' ? 'What for' : 'Where from'}</p>
            <div className="space-y-2">
              {rows.map((r) => (
                <div key={r.key} className="grid grid-cols-[1fr_7rem_auto] gap-2 sm:grid-cols-[1fr_8rem_1fr_auto]">
                  <AccountSelect
                    use={type === 'MONEY_OUT' ? 'out' : 'in'}
                    label="Account"
                    value={r.accountId}
                    onChange={(id) => setRow(r.key, { accountId: id })}
                  />
                  <Money value={r.amount} onChange={(v) => setRow(r.key, { amount: v })} label="Amount" required />
                  <input
                    className="input order-last col-span-3 sm:order-none sm:col-span-1"
                    placeholder="Details (optional)"
                    aria-label="Details"
                    value={r.memo}
                    maxLength={200}
                    onChange={(e) => setRow(r.key, { memo: e.target.value })}
                  />
                  <RemoveRow disabled={rows.length === 1} onClick={() => setRows((a) => a.filter((x) => x !== r))} />
                </div>
              ))}
            </div>
            <button
              type="button"
              className="btn-ghost mt-2 h-8 px-2 text-xs"
              onClick={() => setRows((a) => [...a, newRow()])}
            >
              <Plus className="size-4" /> Split over another account
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={type === 'MONEY_OUT' ? 'Paid from' : 'Received in'}>
              {fixed ? (
                <input className="input" disabled value={account(accountId)?.name ?? ''} />
              ) : (
                <AccountSelect
                  use="money"
                  bookId={bookId || undefined}
                  value={accountId}
                  onChange={setAccountId}
                  empty={type === 'MONEY_OUT' ? 'Not paid yet' : undefined}
                />
              )}
            </Field>
            {partyType && (
              <Field
                label={type === 'MONEY_OUT' && partyType === 'SUPPLIER' ? 'Paid to (optional)' : PARTY_LABEL[partyType]}
                hint={partyType === 'SUPPLIER' ? 'A new name is added to your vendors' : undefined}
              >
                <PartyPicker type={partyType} value={who} onChange={setWho} bookId={bookId || undefined} />
              </Field>
            )}
          </div>
          {type === 'MONEY_OUT' && book?.companyId && (
            <div className="rounded-2xl bg-white p-4 ring-1 ring-ink-100">
              <GstFields value={gst} onChange={setGst} />
              {tax > 0 && (
                <p className="mt-3 text-sm text-ink-600">
                  {formatInr(tax)} GST credit for {shortName(book)}. The bill comes to{' '}
                  <strong className="font-medium text-ink-950">
                    {formatInr(gst.mode === 'ADDED' ? typed + tax : typed)}
                  </strong>
                  .
                </p>
              )}
            </div>
          )}
        </>
      )}

      {manual && (
        <div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Account</th>
                  <th className="w-32 text-right">Debit</th>
                  <th className="w-32 text-right">Credit</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const needs = PARTY_OF[account(r.accountId)?.key ?? ''];
                  return (
                    <tr key={r.key} className="align-top">
                      <td className="space-y-2 pl-1">
                        <AccountSelect
                          use="all"
                          label="Account"
                          bookId={bookId || undefined}
                          value={r.accountId}
                          onChange={(id) => setRow(r.key, { accountId: id, party: noParty })}
                        />
                        {needs && (
                          <PartyPicker
                            type={needs}
                            value={r.party}
                            bookId={bookId || undefined}
                            placeholder={`${PARTY_LABEL[needs]} (optional)`}
                            onChange={(p) => setRow(r.key, { party: p })}
                          />
                        )}
                      </td>
                      <td>
                        <Money
                          label="Debit"
                          value={r.amount}
                          onChange={(v) => setRow(r.key, { amount: v, credit: '' })}
                        />
                      </td>
                      <td>
                        <Money
                          label="Credit"
                          value={r.credit}
                          onChange={(v) => setRow(r.key, { credit: v, amount: '' })}
                        />
                      </td>
                      <td className="pr-1">
                        <RemoveRow
                          disabled={rows.length === 1}
                          onClick={() => setRows((a) => a.filter((x) => x !== r))}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="font-medium">
                  <td>Total</td>
                  <td className="text-right tabular-nums">{formatInr(typed)}</td>
                  <td className="text-right tabular-nums">{formatInr(total(rows, 'credit'))}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              className="btn-ghost h-8 px-2 text-xs"
              onClick={() => setRows((a) => [...a, newRow()])}
            >
              <Plus className="size-4" /> Add a line
            </button>
            {type === 'JOURNAL' ? (
              <p className={cx('text-sm', off ? 'text-red-700' : 'text-ink-500')}>
                {off ? `Debits and credits differ by ${formatInr(Math.abs(off))}` : 'Debits and credits are equal'}
              </p>
            ) : (
              <p className="text-sm text-ink-500">
                Money you had is a debit; money you owed is a credit. The rest goes to owner's money.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={type === 'MONEY_OUT' ? 'Bill or payment reference' : 'Reference'}>
          <input
            className="input"
            value={reference}
            maxLength={100}
            placeholder="Bill no., UTR or cheque no."
            onChange={(e) => setReference(e.target.value)}
          />
        </Field>
        <Field label="Note">
          <input className="input" value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </div>
      <ErrorText error={save.error} />
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="btn-gold" disabled={save.isPending || (type === 'JOURNAL' && !!off)}>
          {save.isPending && <Spinner />} Save
        </button>
      </div>
    </form>
  );
}

export function Money({
  value,
  onChange,
  label,
  required,
  max,
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
  required?: boolean;
  max?: number;
}) {
  return (
    <input
      className="input text-right tabular-nums"
      type="number"
      min={required ? '0.01' : '0'}
      max={max}
      step="0.01"
      inputMode="decimal"
      value={value}
      aria-label={label}
      required={required}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function RemoveRow({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <button
      type="button"
      className="btn-ghost size-10 px-0"
      disabled={disabled}
      onClick={onClick}
      aria-label="Remove line"
    >
      <Trash2 className="size-4" />
    </button>
  );
}

export interface GstDraft {
  mode: GstMode;
  rate: string;
  interState: boolean;
}

/** GST on a bill: none, inside the amount, or on top of it. */
export function GstFields({ value, onChange }: { value: GstDraft; onChange: (v: GstDraft) => void }) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <Field label="GST on the bill">
        <select
          className="input w-auto"
          value={value.mode}
          onChange={(e) => onChange({ ...value, mode: e.target.value as GstMode })}
        >
          <option value="NONE">No GST to claim</option>
          <option value="INCLUDED">Included in the amount</option>
          <option value="ADDED">Added on top</option>
        </select>
      </Field>
      {value.mode !== 'NONE' && (
        <>
          <Field label="Rate (%)">
            <input
              className="input w-24"
              type="number"
              min="0.01"
              max="40"
              step="0.01"
              required
              value={value.rate}
              onChange={(e) => onChange({ ...value, rate: e.target.value })}
            />
          </Field>
          <label className="flex h-10 items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-gold-500"
              checked={value.interState}
              onChange={(e) => onChange({ ...value, interState: e.target.checked })}
            />
            Supplier is in another state (IGST)
          </label>
        </>
      )}
    </div>
  );
}
export const noGst: GstDraft = { mode: 'NONE', rate: '3', interState: false };
