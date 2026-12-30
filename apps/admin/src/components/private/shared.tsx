import type { AccessStatus, OrderRequestStatus } from '@jeweller/api';
import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { copy } from '../affiliates/shared';
import { Field, type Tone } from '../ui';

export const ACCESS_STATUS: Record<AccessStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'Waiting for you', tone: 'warn' },
  APPROVED: { label: 'Has access', tone: 'good' },
  ENDED: { label: 'Time over', tone: 'neutral' },
  REJECTED: { label: 'Rejected', tone: 'bad' },
  REVOKED: { label: 'Access removed', tone: 'bad' },
};
export const REQUEST_STATUS: Record<OrderRequestStatus, { label: string; tone: Tone }> = {
  PENDING: { label: 'Waiting for you', tone: 'warn' },
  ACCEPTED: { label: 'Accepted', tone: 'good' },
  REJECTED: { label: 'Rejected', tone: 'bad' },
};

export const refresh = (qc: QueryClient) => void qc.invalidateQueries({ queryKey: ['private-stores'] });

/** A change to a private store: refreshes every list and says it worked. */
export function useChange<T, R>(fn: (v: T) => Promise<R>, done: string | ((r: R) => string), after?: (r: R) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (r) => {
      refresh(qc);
      toast.success(typeof done === 'string' ? done : done(r));
      after?.(r);
    },
  });
}

const HOUR = 3600_000;
const PERIODS = [
  { value: 'forever', label: 'Until I remove it', ms: null },
  { value: '1h', label: '1 hour', ms: HOUR },
  { value: '6h', label: '6 hours', ms: 6 * HOUR },
  { value: '1d', label: '1 day', ms: 24 * HOUR },
  { value: '3d', label: '3 days', ms: 72 * HOUR },
  { value: '7d', label: '7 days', ms: 7 * 24 * HOUR },
  { value: '30d', label: '30 days', ms: 30 * 24 * HOUR },
] as const;

/** Date and time as a datetime-local input wants it, in this computer's time zone. */
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export interface Period {
  choice: string;
  custom: string;
}
export const newPeriod = (choice: 'forever' | '7d'): Period => ({
  choice,
  custom: local(new Date(Date.now() + 24 * HOUR)),
});

/** When the chosen period ends, counted from now; null is until it is removed. */
export function periodEnd(p: Period): string | null {
  if (p.choice === 'custom') return new Date(p.custom).toISOString();
  const ms = PERIODS.find((x) => x.value === p.choice)?.ms ?? null;
  return ms === null ? null : new Date(Date.now() + ms).toISOString();
}

export function PeriodField({
  value,
  onChange,
  temporary,
}: {
  value: Period;
  onChange: (p: Period) => void;
  /** Always ends, so "until I remove it" is not offered. */
  temporary?: boolean;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Works for">
        <select className="input" value={value.choice} onChange={(e) => onChange({ ...value, choice: e.target.value })}>
          {PERIODS.filter((p) => !temporary || p.ms !== null).map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
          <option value="custom">Until a date and time</option>
        </select>
      </Field>
      {value.choice === 'custom' && (
        <Field label="Ends on">
          <input
            type="datetime-local"
            className="input"
            required
            min={local(new Date())}
            value={value.custom}
            onChange={(e) => onChange({ ...value, custom: e.target.value })}
          />
        </Field>
      )}
    </div>
  );
}

/** Text to hand to a customer, with buttons to copy it or open WhatsApp. */
export function ShareText({ text, phone }: { text: string; phone?: string | null }) {
  const digits = (phone ?? '').replace(/\D/g, '').replace(/^0+/, '');
  const to = digits.length === 10 ? `91${digits}` : digits;
  return (
    <div className="space-y-3">
      <p className="rounded-xl border border-ink-200 bg-white p-4 text-sm break-words whitespace-pre-line">{text}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-gold" onClick={() => copy(text)}>
          <Copy className="size-4" /> Copy
        </button>
        <a
          className="btn-secondary"
          href={`https://wa.me/${to}?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
        >
          Send on WhatsApp
        </a>
      </div>
    </div>
  );
}

/** One optional short text; empty counts as none. */
export function useNote() {
  const [note, setNote] = useState('');
  return { note, setNote, value: note.trim() || undefined };
}

export const when = (d: string) =>
  new Date(d).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
