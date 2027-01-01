import { ApiError } from '@jeweller/api';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getStoreApi, getStoreConfig, isLocked } from '@/lib/store';
import { inr } from '@/lib/storeClient';

export const metadata: Metadata = { title: 'Your order request', robots: { index: false } };

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

/** A bag sent to a private brand: whether it was accepted, and what it asked for. */
export default async function RequestPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ placed?: string }>;
}) {
  const config = await getStoreConfig();
  if (!config) return null;
  const r = await (await getStoreApi()).store.orderRequest((await params).token).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  const placed = (await searchParams).placed === '1';
  const a = r.address;
  const title = {
    PENDING: placed ? 'Thank you! We have your request.' : 'Waiting for our answer',
    ACCEPTED: 'We accepted your order',
    REJECTED: 'We could not take this order',
  }[r.status];
  const text = {
    PENDING: `${config.name} checks it and gets back to you${r.contact.email ? ` at ${r.contact.email}` : ''}. Nothing is paid yet.`,
    ACCEPTED: 'It is an order now. Follow it and see what is due on the order page.',
    REJECTED: 'Please contact us if you have a question.',
  }[r.status];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <p className="text-xs font-semibold tracking-[0.3em] text-brand uppercase">Order request {r.number}</p>
      <h1 className="mt-2 font-display text-4xl font-light">{title}</h1>
      <p className="mt-2 opacity-70">Sent {when(r.createdAt)}</p>

      <section className="mt-8 rounded-3xl border-2 border-brand/30 bg-brand-soft/40 p-6">
        <p>{text}</p>
        {r.reply && <p className="mt-3 rounded-2xl bg-white p-4 text-sm whitespace-pre-line">{r.reply}</p>}
        {r.order?.token && (
          <Link href={`/orders/${r.order.token}`} className="btn-store mt-5">
            Open order {r.order.number}
          </Link>
        )}
      </section>

      <div className="mt-10 grid gap-8 md:grid-cols-[1fr_280px]">
        <section>
          <h2 className="font-display text-2xl">{r.status === 'ACCEPTED' ? 'What you asked for' : 'Items'}</h2>
          <ul className="mt-4 divide-y divide-stone-200 border-y border-stone-200">
            {r.items.map((i) => (
              <li key={i.sku} className="flex items-center gap-4 py-3 text-sm">
                <span className="size-14 shrink-0 overflow-hidden rounded-lg bg-brand-soft">
                  {i.imageUrl && <img src={i.imageUrl} alt="" className="size-full object-cover" />}
                </span>
                <span className="min-w-0 flex-1">
                  {i.quantity} × {i.name}
                  <span className="block text-xs opacity-50">{[i.variant, i.sku].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="text-right tabular-nums">
                  {inr(i.lineTotal)}
                  {i.discount > 0 && <span className="block text-xs text-emerald-700">−{inr(i.discount)} offer</span>}
                </span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="opacity-70">Subtotal</dt>
              <dd>{inr(r.subtotal)}</dd>
            </div>
            {r.discountTotal > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Offers{r.codes.length ? ` (${r.codes.join(', ')})` : ''}</dt>
                <dd>−{inr(r.discountTotal)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="opacity-70">Delivery</dt>
              <dd>{r.shippingTotal ? inr(r.shippingTotal) : 'Free'}</dd>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd>{inr(r.total)}</dd>
            </div>
          </dl>
        </section>
        <aside className="space-y-6 text-sm">
          <div>
            <h3 className="text-xs font-semibold tracking-[0.18em] uppercase opacity-60">Delivering to</h3>
            <p className="mt-2 leading-relaxed">
              {r.contact.name}
              <br />
              {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}
              <br />
              {a.city}, {a.state} {a.pincode}
              <br />
              {r.contact.phone}
            </p>
          </div>
          {r.note && <p className="rounded-2xl bg-stone-100 p-4 leading-relaxed whitespace-pre-line">{r.note}</p>}
          {!isLocked(config) && (
            <Link href="/shop" className="block underline opacity-70">
              Back to the collection
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
