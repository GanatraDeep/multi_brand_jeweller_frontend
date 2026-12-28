import { formatInr, type PaymentInput } from '@jeweller/api';
import { IndianRupee } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { formatDateTime, PAYMENT_METHODS, titleCase } from '../lib/format';
import { ErrorText, Spinner } from './ui';

const METHODS = PAYMENT_METHODS.filter((m) => m !== 'CREDIT') as PaymentInput['method'][];

/** Collect (or pay) part or all of what is due, with a UPI/cheque reference. */
export function RecordPayment({
  due,
  label,
  pending,
  error,
  defaultMethod = 'UPI',
  onSubmit,
}: {
  due: number;
  label: string;
  pending: boolean;
  error: unknown;
  defaultMethod?: PaymentInput['method'];
  onSubmit: (p: PaymentInput) => void;
}) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState(defaultMethod);
  const [reference, setReference] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ amount: Number(amount || due), method, reference: reference || undefined });
    setAmount('');
    setReference('');
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-gold-200 bg-gold-50/50 p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-medium text-ink-900">
          <IndianRupee className="size-4 text-gold-600" /> {label}
        </p>
        <p className="text-sm text-ink-500">
          Due <span className="font-semibold text-red-600">{formatInr(due)}</span>
        </p>
      </div>
      <div className="grid gap-2 sm:grid-cols-[1fr_9rem_1fr_auto]">
        <input
          className="input"
          type="number"
          min="0.01"
          max={due}
          step="0.01"
          placeholder={`${due} (full)`}
          aria-label="Amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <select
          className="input"
          aria-label="Method"
          value={method}
          onChange={(e) => setMethod(e.target.value as PaymentInput['method'])}
        >
          {METHODS.map((m) => (
            <option key={m} value={m}>
              {titleCase(m)}
            </option>
          ))}
        </select>
        <input
          className="input"
          placeholder="UTR / cheque no. (optional)"
          aria-label="Reference"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? <Spinner /> : 'Save'}
        </button>
      </div>
      <ErrorText error={error} />
    </form>
  );
}

export function PaymentHistory({
  payments,
}: {
  payments: { id: string; amount: string; method: string; paidAt: string; reference: string | null }[];
}) {
  if (!payments.length) return null;
  return (
    <div>
      <p className="label">Payments</p>
      <ul className="divide-y divide-ink-100 rounded-xl bg-white ring-1 ring-ink-100">
        {payments.map((p) => (
          <li key={p.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
            <span>
              <span className="font-medium">{p.method === 'NOTE' ? 'Taken off by a note' : titleCase(p.method)}</span>
              {p.reference && <span className="text-ink-400"> · {p.reference}</span>}
              <span className="block text-xs text-ink-400">{formatDateTime(p.paidAt)}</span>
            </span>
            <span className="font-medium tabular-nums text-emerald-700">+{formatInr(p.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
