'use client';

import { useState } from 'react';
import { Labelled, Outcome, useAction } from '@/components/affiliate/ui';
import { inr, storeFetch } from '@/lib/storeClient';

const EMPTY = { code: '', type: 'PERCENT' as 'PERCENT' | 'FIXED', value: '', minOrder: '', endsOn: '', usageLimit: '' };

export function CouponForm({ maxPercent }: { maxPercent: number }) {
  const { busy, error, done, run } = useAction();
  const [f, setF] = useState(EMPTY);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const fixed = f.type === 'FIXED';
  /** A rupee discount needs an order big enough to stay within the brand's limit. */
  const needed = fixed && Number(f.value) > 0 ? Math.ceil((Number(f.value) * 100) / maxPercent) : 0;

  return (
    <form
      className="panel-card space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const made = await run(
          () =>
            storeFetch('affiliate/coupons', {
              body: {
                code: f.code,
                type: f.type,
                value: Number(f.value),
                minOrder: f.minOrder ? Number(f.minOrder) : null,
                endsOn: f.endsOn || null,
                usageLimit: f.usageLimit ? Number(f.usageLimit) : null,
              },
            }),
          'Your coupon is live.',
        );
        if (made) setF(EMPTY);
      }}
    >
      <h2 className="font-display text-xl">New coupon</h2>
      <Labelled label="Code">
        <input
          className="panel-input font-mono uppercase"
          required
          pattern="[A-Za-z0-9_\-]{4,30}"
          title="4 to 30 letters, numbers, - or _"
          value={f.code}
          onChange={set('code')}
        />
      </Labelled>
      <div className="grid grid-cols-2 gap-3">
        <Labelled label="Type">
          <select className="panel-input" value={f.type} onChange={set('type')}>
            <option value="PERCENT">% off</option>
            <option value="FIXED">₹ off</option>
          </select>
        </Labelled>
        <Labelled label="Discount" hint={fixed ? undefined : `Up to ${maxPercent}%`}>
          <input
            className="panel-input"
            type="number"
            required
            min={1}
            max={fixed ? undefined : maxPercent}
            step="any"
            value={f.value}
            onChange={set('value')}
          />
        </Labelled>
      </div>
      <Labelled
        label={needed ? 'Smallest order (₹)' : 'Smallest order (₹, optional)'}
        hint={needed ? `At least ${inr(needed)} for this discount` : undefined}
      >
        <input
          className="panel-input"
          type="number"
          min={needed}
          required={needed > 0}
          value={f.minOrder}
          onChange={set('minOrder')}
        />
      </Labelled>
      <Labelled label="Last day (optional)">
        <input className="panel-input" type="date" value={f.endsOn} onChange={set('endsOn')} />
      </Labelled>
      <Labelled label="How many times it can be used (optional)">
        <input
          className="panel-input"
          type="number"
          min={1}
          step={1}
          value={f.usageLimit}
          onChange={set('usageLimit')}
        />
      </Labelled>
      <Outcome error={error} done={done} />
      <button type="submit" className="btn-panel w-full" disabled={busy}>
        {busy ? 'Please wait…' : 'Create coupon'}
      </button>
    </form>
  );
}

export function CouponToggle({ id, active }: { id: string; active: boolean }) {
  const { busy, error, run } = useAction();
  return (
    <div>
      <button
        type="button"
        className="btn-panel-quiet"
        disabled={busy}
        onClick={() =>
          run(() => storeFetch(`affiliate/coupons/${id}`, { method: 'PATCH', body: { isActive: !active } }))
        }
      >
        {active ? 'Pause' : 'Resume'}
      </button>
      <Outcome error={error} done={null} />
    </div>
  );
}
