import type { AffiliateOrder } from '@jeweller/api';
import { day } from '@/lib/affiliate';
import { inr } from '@/lib/storeClient';
import { Pill } from './ui';

/** Where an order's commission is: on its way, in the wallet, or gone. */
export function CommissionStatus({ order: o }: { order: AffiliateOrder }) {
  if (o.status === 'APPROVED') return <Pill tone="good">In your wallet</Pill>;
  if (o.status === 'REVERSED') return <Pill tone="bad">Order cancelled</Pill>;
  return (
    <Pill tone="warn">
      {o.waitingFor === 'DELIVERY'
        ? 'After delivery'
        : o.waitingFor === 'PAYMENT'
          ? 'After payment'
          : o.availableAt
            ? `On ${day(o.availableAt)}`
            : 'In return window'}
    </Pill>
  );
}

export function OrderList({ orders }: { orders: AffiliateOrder[] }) {
  return (
    <ul className="divide-y divide-stone-100">
      {orders.map((o) => (
        <li key={o.id} className="py-4">
          <details>
            <summary className="flex cursor-pointer list-none items-start justify-between gap-4">
              <span className="min-w-0">
                <span className="block font-medium">{o.order.number}</span>
                <span className="block text-sm text-stone-500">
                  {day(o.createdAt)} · {o.via === 'COUPON' ? 'your coupon' : 'your link'} · {inr(o.eligibleValue)} sold
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span
                  className={`block font-semibold tabular-nums ${o.status === 'REVERSED' ? 'text-stone-400 line-through' : ''}`}
                >
                  {inr(o.net)}
                </span>
                <CommissionStatus order={o} />
              </span>
            </summary>
            <div className="mt-3 space-y-1.5 rounded-lg bg-stone-50 p-4 text-sm">
              {o.lines.map((l, i) => (
                <div key={`${l.sku}-${i}`} className="flex justify-between gap-4">
                  <span className="min-w-0 text-stone-600">
                    {l.name} × {l.quantity}
                    <span className="block text-xs text-stone-500">
                      {inr(l.value)} at {l.type === 'PERCENT' ? `${l.rate}%` : `${inr(l.rate)} a piece`}
                    </span>
                  </span>
                  <span className="tabular-nums">{inr(l.commission)}</span>
                </div>
              ))}
              {o.couponDiscount > 0 && (
                <div className="flex justify-between gap-4 border-t border-stone-200 pt-1.5">
                  <span className="text-stone-600">Your coupon's discount</span>
                  <span className="tabular-nums">−{inr(o.couponDiscount)}</span>
                </div>
              )}
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
