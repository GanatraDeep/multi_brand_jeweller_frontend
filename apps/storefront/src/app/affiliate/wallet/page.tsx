import type { Metadata } from 'next';
import { Pages, pageOf } from '@/components/affiliate/Pages';
import { Empty, PageTitle, Pill } from '@/components/affiliate/ui';
import { day, requireAffiliate } from '@/lib/affiliate';
import { inr } from '@/lib/storeClient';
import { WithdrawForm } from './WithdrawForm';

export const metadata: Metadata = { title: 'Wallet' };

const STATUS = {
  REQUESTED: { tone: 'warn', label: 'Being processed' },
  PAID: { tone: 'good', label: 'Paid' },
  REJECTED: { tone: 'bad', label: 'Not paid' },
} as const;

export default async function WalletPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; withdrawals?: string }>;
}) {
  const sp = await searchParams;
  const { me, api } = await requireAffiliate();
  const [entries, withdrawals] = await Promise.all([
    api.wallet({ page: pageOf(sp.page), pageSize: 20 }),
    api.withdrawals({ page: pageOf(sp.withdrawals), pageSize: 10 }),
  ]);
  const { balance: b, affiliate: a } = me;

  return (
    <>
      <PageTitle title="Wallet" />
      <div className="grid gap-4 md:grid-cols-2">
        <section className="panel-card">
          <p className="text-sm text-stone-600">Ready to withdraw</p>
          <p className="mt-1 text-4xl font-semibold">{inr(b.wallet)}</p>
          <dl className="mt-6 space-y-2 border-t border-stone-100 pt-4 text-sm">
            {(
              [
                ['On the way from recent orders', b.pending],
                ['Being processed', b.inReview],
                ['Paid to you so far', b.paidOut],
              ] as const
            ).map(([label, n]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-stone-600">{label}</dt>
                <dd className="font-medium tabular-nums">{inr(n)}</dd>
              </div>
            ))}
          </dl>
        </section>
        <WithdrawForm
          wallet={b.wallet}
          min={a.effectiveMinWithdrawal}
          methods={me.program.payoutMethods}
          payout={a.payout}
          active={a.status === 'ACTIVE'}
        />
      </div>

      {withdrawals.total > 0 && (
        <section className="panel-card mt-6">
          <h2 className="font-display text-xl">Withdrawals</h2>
          <ul className="mt-2 divide-y divide-stone-100">
            {withdrawals.items.map((w) => (
              <li key={w.id} className="flex items-start justify-between gap-4 py-3.5">
                <div className="min-w-0 text-sm">
                  <p className="font-medium">
                    #{w.number} to{' '}
                    {w.method === 'UPI' ? w.payout.upiId : `account …${w.payout.accountNumber.slice(-4)}`}
                  </p>
                  <p className="text-stone-500">{day(w.createdAt)}</p>
                  {w.reference && <p className="break-all text-stone-500">Reference {w.reference}</p>}
                  {w.note && <p className="text-stone-600">{w.note}</p>}
                  {w.proofUrl && (
                    <a href={w.proofUrl} target="_blank" rel="noreferrer" className="underline">
                      See the payment proof
                    </a>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-semibold tabular-nums">{inr(w.amount)}</p>
                  <Pill tone={STATUS[w.status].tone}>{STATUS[w.status].label}</Pill>
                </div>
              </li>
            ))}
          </ul>
          <Pages
            path="/affiliate/wallet"
            param="withdrawals"
            query={{ page: sp.page }}
            page={withdrawals.page}
            pageSize={withdrawals.pageSize}
            total={withdrawals.total}
          />
        </section>
      )}

      <section className="panel-card mt-6">
        <h2 className="font-display text-xl">Money in and out</h2>
        {entries.items.length ? (
          <ul className="mt-2 divide-y divide-stone-100">
            {entries.items.map((e) => (
              <li key={e.id} className="flex justify-between gap-4 py-3.5 text-sm">
                <div>
                  <p>{e.note}</p>
                  <p className="text-stone-500">{day(e.createdAt)}</p>
                </div>
                <p className={`shrink-0 font-semibold tabular-nums ${e.amount > 0 ? 'text-emerald-700' : ''}`}>
                  {e.amount > 0 ? '+' : '−'}
                  {inr(Math.abs(e.amount))}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Nothing here yet">
            Commission shows up once an order is delivered and can no longer be returned.
          </Empty>
        )}
        <Pages
          path="/affiliate/wallet"
          query={{ withdrawals: sp.withdrawals }}
          page={entries.page}
          pageSize={entries.pageSize}
          total={entries.total}
        />
      </section>
    </>
  );
}
