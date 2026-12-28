'use client';

import type { AffiliatePayout, AffiliatePayoutMethod } from '@jeweller/api';
import Link from 'next/link';
import { useState } from 'react';
import { Labelled, Outcome, useAction } from '@/components/affiliate/ui';
import { inr, storeFetch } from '@/lib/storeClient';

const ready = (p: AffiliatePayout, m: AffiliatePayoutMethod) =>
  m === 'UPI' ? !!p.upiId : !!(p.accountName && p.accountNumber && p.ifsc);

export function WithdrawForm({
  wallet,
  min,
  methods,
  payout,
  active,
}: {
  wallet: number;
  min: number;
  methods: AffiliatePayoutMethod[];
  payout: AffiliatePayout;
  active: boolean;
}) {
  const { busy, error, done, run } = useAction();
  const [method, setMethod] = useState(methods.find((m) => ready(payout, m)) ?? methods[0]!);
  const [amount, setAmount] = useState('');
  const enough = active && wallet >= min && wallet > 0;
  const hasDetails = ready(payout, method);

  return (
    <form
      className="panel-card space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const sent = await run(
          () => storeFetch('affiliate/withdrawals', { body: { amount: Number(amount), method } }),
          'Request sent. You will get an email when it is paid.',
        );
        if (sent) setAmount('');
      }}
    >
      <h2 className="font-display text-xl">Withdraw</h2>
      {methods.length > 1 && (
        <fieldset className="flex flex-wrap gap-5 text-sm">
          <legend className="sr-only">Pay me by</legend>
          {methods.map((m) => (
            <label key={m} className="flex cursor-pointer items-center gap-2">
              <input
                type="radio"
                name="method"
                className="size-4 accent-(--brand-primary)"
                checked={method === m}
                onChange={() => setMethod(m)}
              />
              {m === 'UPI' ? 'UPI' : 'Bank account'}
            </label>
          ))}
        </fieldset>
      )}
      {hasDetails ? (
        <p className="text-sm text-stone-600">
          To {method === 'UPI' ? payout.upiId : `${payout.accountName}, account …${payout.accountNumber.slice(-4)}`}.{' '}
          <Link href="/affiliate/account#payout" className="text-stone-900 underline">
            Change
          </Link>
        </p>
      ) : (
        <p className="text-sm">
          <Link href="/affiliate/account#payout" className="font-medium underline">
            Add your {method === 'UPI' ? 'UPI id' : 'bank account'}
          </Link>{' '}
          so we know where to send the money.
        </p>
      )}
      <Labelled label="Amount (₹)" hint={`From ${inr(min)}`}>
        <span className="flex gap-2">
          <input
            className="panel-input"
            type="number"
            required
            min={min || 0.01}
            max={wallet}
            step="0.01"
            disabled={!enough}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <button
            type="button"
            className="btn-panel-quiet"
            disabled={!enough}
            onClick={() => setAmount(String(wallet))}
          >
            All
          </button>
        </span>
      </Labelled>
      <Outcome error={error} done={done} />
      <button type="submit" className="btn-panel w-full" disabled={busy || !enough || !hasDetails}>
        {busy ? 'Please wait…' : 'Request withdrawal'}
      </button>
      {active && !enough && (
        <p className="text-center text-sm text-stone-500">You can withdraw once your wallet reaches {inr(min)}.</p>
      )}
    </form>
  );
}
