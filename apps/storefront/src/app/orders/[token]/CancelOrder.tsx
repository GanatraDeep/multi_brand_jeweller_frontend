'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { storeFetch } from '@/lib/storeClient';

const REASONS = [
  'Ordered by mistake',
  'Want to change the size or design',
  'Found a better price',
  'Delivery takes too long',
];

/** Lets the shopper call off their order while the store has not started on it. */
export function CancelOrder({ token, paid }: { token: string; paid: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [other, setOther] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const text = reason === 'other' ? other.trim() : reason;

  if (!open)
    return (
      <button type="button" className="underline opacity-70 hover:opacity-100" onClick={() => setOpen(true)}>
        Cancel this order
      </button>
    );
  return (
    <div className="rounded-2xl border border-stone-200 p-4">
      <h3 className="font-display text-lg">Cancel this order?</h3>
      <p className="mt-1 opacity-70">Tell us why, so we can do better.</p>
      <div className="mt-3 space-y-2">
        {[...REASONS, 'other'].map((r) => (
          <label key={r} className="flex items-center gap-2">
            <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
            {r === 'other' ? 'Something else' : r}
          </label>
        ))}
        {reason === 'other' && (
          <textarea
            className="w-full rounded-xl border border-stone-300 bg-white p-2"
            rows={2}
            maxLength={300}
            placeholder="Your reason"
            value={other}
            onChange={(e) => setOther(e.target.value)}
          />
        )}
      </div>
      {paid && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-amber-900">We will refund what you paid.</p>}
      {error && <p className="mt-3 text-red-600">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy || text.length < 2}
          className="rounded-full bg-red-700 px-5 py-2.5 font-medium text-white disabled:opacity-40"
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await storeFetch(`orders/${token}/cancel`, { body: { reason: text } });
              router.refresh();
            } catch (e) {
              setError((e as Error).message);
              setBusy(false);
            }
          }}
        >
          {busy ? 'Cancelling…' : 'Yes, cancel order'}
        </button>
        <button type="button" className="underline opacity-70" onClick={() => setOpen(false)}>
          Keep my order
        </button>
      </div>
    </div>
  );
}
