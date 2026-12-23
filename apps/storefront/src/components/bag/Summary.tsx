import type { CartQuote } from '@jeweller/api';
import { inr } from '@/lib/storeClient';

/** Subtotal, offers, delivery and total of a priced bag. */
export function Summary({ quote, loading }: { quote: CartQuote | null; loading?: boolean }) {
  if (!quote) return <div className="h-40 animate-pulse rounded-2xl bg-stone-100" />;
  const row = 'flex justify-between gap-4';
  return (
    <dl className={`space-y-2 text-sm transition ${loading ? 'opacity-60' : ''}`}>
      <div className={row}>
        <dt className="opacity-70">Subtotal</dt>
        <dd className="tabular-nums">{inr(quote.subtotal)}</dd>
      </div>
      {quote.applied.map((a) => (
        <div key={a.id} className={`${row} text-emerald-700`}>
          <dt>
            {a.name}
            {a.code && <span className="ml-1 font-mono text-xs">({a.code})</span>}
          </dt>
          <dd className="tabular-nums">{a.freeShipping ? 'Free delivery' : `−${inr(a.amount)}`}</dd>
        </div>
      ))}
      <div className={row}>
        <dt className="opacity-70">Delivery</dt>
        <dd className="tabular-nums">{quote.shipping ? inr(quote.shipping) : 'Free'}</dd>
      </div>
      {quote.codFee > 0 && (
        <div className={row}>
          <dt className="opacity-70">Cash on delivery charge</dt>
          <dd className="tabular-nums">{inr(quote.codFee)}</dd>
        </div>
      )}
      <div className={`${row} border-t border-stone-200 pt-3 text-base font-semibold`}>
        <dt>Total</dt>
        <dd className="tabular-nums">{inr(quote.total)}</dd>
      </div>
      {quote.advance > 0 && (
        <div className="space-y-1.5 rounded-xl bg-stone-100 px-3 py-2.5">
          <div className={`${row} font-semibold`}>
            <dt>Pay now</dt>
            <dd className="tabular-nums">{inr(quote.advance)}</dd>
          </div>
          <div className={row}>
            <dt className="opacity-70">Pay on delivery</dt>
            <dd className="tabular-nums">{inr(quote.codBalance)}</dd>
          </div>
        </div>
      )}
      {quote.discountTotal > 0 && (
        <p className="rounded-xl bg-emerald-50 px-3 py-2 text-center text-xs font-medium text-emerald-800">
          You save {inr(quote.discountTotal)} on this order
        </p>
      )}
    </dl>
  );
}
