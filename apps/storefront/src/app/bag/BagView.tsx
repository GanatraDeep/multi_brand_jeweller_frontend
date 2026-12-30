'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useBag } from '@/components/bag/BagProvider';
import { CouponBox } from '@/components/bag/CouponBox';
import { Summary } from '@/components/bag/Summary';
import { useQuote } from '@/components/bag/useQuote';
import { inr } from '@/lib/storeClient';

export function BagView({ freeAbove, minOrder }: { freeAbove: number | null; minOrder: number | null }) {
  const bag = useBag();
  const { quote, loading, error } = useQuote(bag.items, bag.code, undefined, bag.ready);

  // Drop items the shop no longer sells.
  useEffect(() => {
    for (const sku of quote?.missing ?? []) bag.remove(sku);
  }, [quote?.missing, bag.remove]);

  if (!bag.ready) return <div className="h-64 animate-pulse rounded-3xl bg-stone-100" />;
  if (!bag.items.length)
    return (
      <div className="py-20 text-center">
        <p className="font-display text-3xl font-light">Your bag is empty</p>
        <p className="mt-2 opacity-70">Find something you love.</p>
        <Link href="/shop" className="btn-store mt-8">
          Start shopping
        </Link>
      </div>
    );

  const itemsNet = quote ? quote.subtotal - quote.lines.reduce((s, l) => s + l.discount, 0) : 0;
  const toFree = freeAbove && quote && quote.shipping > 0 ? freeAbove - itemsNet : 0;
  const belowMin = !!(minOrder && quote && itemsNet < minOrder);
  const short = quote?.lines.filter((l) => l.available !== null && l.quantity > l.available) ?? [];

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
      <ul className="divide-y divide-stone-200 border-y border-stone-200">
        {bag.items.map((item) => {
          const line = quote?.lines.find((l) => l.sku === item.sku);
          return (
            <li key={item.sku} className="flex gap-4 py-5">
              <Link
                href={`/products/${item.productSku}`}
                className="h-28 w-24 shrink-0 overflow-hidden rounded-store bg-brand-soft"
              >
                {item.imageUrl && <img src={item.imageUrl} alt="" className="size-full object-cover" />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/products/${item.productSku}`}
                      className="font-display text-lg leading-snug hover:underline"
                    >
                      {item.name}
                    </Link>
                    {item.variant && <p className="text-sm opacity-60">{item.variant}</p>}
                  </div>
                  <p className="text-right tabular-nums">
                    {inr(line?.lineTotal ?? item.price * item.quantity)}
                    {line && line.discount > 0 && (
                      <span className="block text-xs text-emerald-700">−{inr(line.discount)} offer</span>
                    )}
                  </p>
                </div>
                {line && line.available !== null && line.quantity > line.available && (
                  <p className="mt-1 text-xs text-red-600">
                    {line.available > 0 ? `Only ${line.available} left` : 'Sold out'}
                  </p>
                )}
                <div className="mt-auto flex items-center justify-between pt-3">
                  <div className="flex h-10 items-center rounded-full ring-1 ring-stone-300">
                    <button
                      type="button"
                      aria-label={`Fewer ${item.name}`}
                      className="size-10 disabled:opacity-30"
                      disabled={item.quantity <= item.moq}
                      onClick={() => bag.setQuantity(item.sku, item.quantity - 1)}
                    >
                      −
                    </button>
                    <span className="w-7 text-center text-sm tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`More ${item.name}`}
                      className="size-10"
                      onClick={() => bag.setQuantity(item.sku, item.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                  <button
                    type="button"
                    className="text-sm underline opacity-60 hover:opacity-100"
                    onClick={() => bag.remove(item.sku)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <aside className="space-y-5 self-start rounded-3xl border border-stone-200 bg-white p-6 lg:sticky lg:top-28">
        <h2 className="font-display text-2xl">Order summary</h2>
        {quote?.hints.map((h) => (
          <p key={h} className="rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand">
            {h}
          </p>
        ))}
        {toFree && toFree > 0 ? (
          <p className="rounded-xl bg-stone-100 px-3 py-2 text-sm">Add {inr(toFree)} more for free delivery</p>
        ) : null}
        <CouponBox code={bag.code} onChange={bag.setCode} quote={quote} />
        <Summary quote={quote} loading={loading} />
        {error && <p className="text-sm text-red-600">{error}</p>}
        {belowMin && <p className="text-sm text-red-600">The minimum order is {inr(minOrder!)}</p>}
        <Link
          href="/checkout"
          aria-disabled={belowMin || short.length > 0}
          className={`btn-store h-14 w-full ${belowMin || short.length ? 'pointer-events-none opacity-40' : ''}`}
        >
          {bag.requestOnly ? 'Continue to order request' : 'Check out'}
        </Link>
        <Link href="/shop" className="block text-center text-sm underline opacity-70">
          Continue shopping
        </Link>
      </aside>
    </div>
  );
}
