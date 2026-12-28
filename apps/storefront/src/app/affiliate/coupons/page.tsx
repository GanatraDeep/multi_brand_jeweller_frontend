import type { Metadata } from 'next';
import { Empty, PageTitle, Pill } from '@/components/affiliate/ui';
import { CopyCode } from '@/components/CopyCode';
import { day, requireAffiliate } from '@/lib/affiliate';
import { inr } from '@/lib/storeClient';
import { CouponForm, CouponToggle } from './CouponForm';

export const metadata: Metadata = { title: 'Coupons' };

const STATUS = {
  active: { tone: 'good', label: 'Active' },
  scheduled: { tone: 'neutral', label: 'Scheduled' },
  paused: { tone: 'neutral', label: 'Paused' },
  ended: { tone: 'neutral', label: 'Ended' },
  used_up: { tone: 'warn', label: 'Used up' },
} as const;

export default async function CouponsPage() {
  const { me, api } = await requireAffiliate();
  const coupons = await api.coupons();
  const rules = me.program.coupons;
  const canAdd = rules.enabled && me.program.enabled && me.affiliate.status === 'ACTIVE';
  return (
    <>
      <PageTitle
        title="Coupons"
        note={`Orders placed with your code count as yours, even without your link.${rules.fromCommission ? ' The discount comes out of your commission.' : ''}`}
      />
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <section className="panel-card py-2! sm:py-2!">
          {coupons.length ? (
            <ul className="divide-y divide-stone-100">
              {coupons.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CopyCode code={c.code} />
                      <Pill tone={STATUS[c.status].tone}>{STATUS[c.status].label}</Pill>
                    </div>
                    <p className="mt-2 text-sm text-stone-600">
                      {c.type === 'PERCENT' ? `${c.value}%` : inr(c.value)} off
                      {c.minOrder ? `, orders from ${inr(c.minOrder)}` : ''}
                      {c.endsAt ? `, until ${day(c.endsAt)}` : ''}
                    </p>
                    <p className="text-sm text-stone-500">
                      Used {c.usedCount}
                      {c.usageLimit ? ` of ${c.usageLimit}` : ''}{' '}
                      {(c.usageLimit ?? c.usedCount) === 1 ? 'time' : 'times'} · {inr(c.discountGiven)} given
                    </p>
                  </div>
                  <CouponToggle id={c.id} active={c.isActive} />
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="No coupons yet">Make a code your followers will remember, like your name and a number.</Empty>
          )}
        </section>
        {canAdd && <CouponForm maxPercent={rules.maxPercent} />}
      </div>
    </>
  );
}
