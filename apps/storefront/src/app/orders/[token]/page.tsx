import { ApiError } from '@jeweller/api';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { CopyCode } from '@/components/CopyCode';
import { getStoreApi, getStoreConfig, isLocked } from '@/lib/store';
import { inr } from '@/lib/storeClient';
import { CancelOrder } from './CancelOrder';
import { ClearBag } from './ClearBag';
import { PayNow } from './PayNow';

export const metadata: Metadata = { title: 'Your order', robots: { index: false } };

const STEPS = ['CREATED', 'VERIFIED', 'PACKED', 'SHIPPED', 'DELIVERED'] as const;
const STEP_LABEL: Record<string, string> = {
  CREATED: 'Placed',
  PROCESSING: 'Preparing',
  VERIFIED: 'Confirmed',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

/** The customer's order page: status, what to pay and how, and what was ordered. */
export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ placed?: string }>;
}) {
  const config = await getStoreConfig();
  if (!config) return null;
  const { token } = await params;
  const placed = (await searchParams).placed === '1';
  const order = await (await getStoreApi()).store.order(token).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  const cancelled = order.status === 'CANCELLED';
  const reached =
    order.status === 'PROCESSING'
      ? 0
      : order.status === 'COMPLETED'
        ? STEPS.length - 1
        : STEPS.indexOf(order.status as (typeof STEPS)[number]);
  const upiQr = order.pay.upi?.link
    ? await QRCode.toString(order.pay.upi.link, { type: 'svg', margin: 1, width: 200 })
    : null;
  const a = order.shippingAddress;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      {placed && <ClearBag />}
      <p className="text-xs font-semibold tracking-[0.3em] text-brand uppercase">Order {order.number}</p>
      <h1 className="mt-2 font-display text-4xl font-light">
        {cancelled ? 'This order was cancelled' : placed ? 'Thank you! Your order is placed.' : 'Your order'}
      </h1>
      <p className="mt-2 opacity-70">
        Placed {when(order.placedAt)}
        {order.contact?.email && ` · We have emailed the details to ${order.contact.email}`}
      </p>
      {cancelled && order.cancelReason && <p className="mt-2 opacity-70">Reason: {order.cancelReason}</p>}

      {!cancelled && (
        <ol className="mt-10 grid grid-cols-5 gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className="text-center">
              <span className={`mx-auto block h-1.5 rounded-full ${i <= reached ? 'bg-brand' : 'bg-stone-200'}`} />
              <span className={`mt-2 block text-xs ${i <= reached ? 'font-semibold' : 'opacity-50'}`}>
                {STEP_LABEL[s]}
              </span>
            </li>
          ))}
        </ol>
      )}

      {!cancelled && order.due > 0 && (
        <section className="mt-10 rounded-3xl border-2 border-brand/30 bg-brand-soft/40 p-6">
          <h2 className="font-display text-2xl">
            {order.paymentMethod !== 'COD'
              ? `To pay: ${inr(order.due)}`
              : order.payNow > 0
                ? `Pay ${inr(order.payNow)} now to confirm`
                : `Pay ${inr(order.due)} when it arrives`}
          </h2>
          {!order.paymentMethod && <p className="mt-2 text-sm opacity-75">{config.name} will tell you how to pay.</p>}
          {order.paymentMethod === 'COD' && order.advance > 0 && (
            <p className="mt-2 text-sm opacity-75">
              {order.payNow > 0
                ? `The remaining ${inr(order.due - order.payNow)} is paid when your order arrives.`
                : `We have received your advance of ${inr(order.advance)}.`}
            </p>
          )}
          {order.pay.razorpay && (
            <div className="mt-4 max-w-sm">
              <p className="mb-4 text-sm opacity-75">Your payment did not go through yet. You can try again now.</p>
              <PayNow order={order} brand={config.name} color={config.theme.colors.primary} />
            </div>
          )}
          {order.pay.upi && (
            <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-center">
              {upiQr && (
                <div
                  className="size-44 shrink-0 rounded-2xl bg-white p-2 [&>svg]:size-full"
                  dangerouslySetInnerHTML={{ __html: upiQr }}
                />
              )}
              <div className="space-y-3 text-sm">
                <p>Scan with any UPI app, or pay to:</p>
                <CopyCode code={order.pay.upi.vpa} />
                <p className="opacity-75">
                  Name: {order.pay.upi.payeeName}. Write <strong>{order.number}</strong> in the note.
                </p>
                {order.pay.upi.link && (
                  <div className="sm:hidden">
                    <a href={order.pay.upi.link} className="btn-store">
                      Open UPI app
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
          {order.pay.bank && (
            <div className="mt-4 text-sm">
              <p>Transfer {inr(order.payNow)} to:</p>
              <p className="mt-2 rounded-2xl bg-white p-4 font-mono whitespace-pre-line">{order.pay.bank}</p>
              <p className="mt-2 opacity-75">
                Use <strong>{order.number}</strong> as the reference. We confirm the order once the money arrives.
              </p>
            </div>
          )}
        </section>
      )}
      {order.paymentStatus === 'PAID' && !cancelled && (
        <p className="mt-8 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          Paid in full. Thank you!
        </p>
      )}

      <div className="mt-10 grid gap-8 md:grid-cols-[1fr_280px]">
        <section>
          <h2 className="font-display text-2xl">Items</h2>
          <ul className="mt-4 divide-y divide-stone-200 border-y border-stone-200">
            {order.items.map((i) => (
              <li key={i.sku} className="flex justify-between gap-4 py-3 text-sm">
                <span>
                  {i.quantity} × {i.name}
                  <span className="block text-xs opacity-50">{i.sku}</span>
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
              <dd>{inr(order.subtotal)}</dd>
            </div>
            {order.discountTotal > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt>Offers{order.discountCodes.length ? ` (${order.discountCodes.join(', ')})` : ''}</dt>
                <dd>−{inr(order.discountTotal)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="opacity-70">Delivery{order.paymentMethod === 'COD' ? ' and COD charge' : ''}</dt>
              <dd>{order.shippingTotal ? inr(order.shippingTotal) : 'Free'}</dd>
            </div>
            <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd>{inr(order.total)}</dd>
            </div>
          </dl>
        </section>
        <aside className="space-y-6 text-sm">
          {a && (
            <div>
              <h3 className="text-xs font-semibold tracking-[0.18em] uppercase opacity-60">Delivering to</h3>
              <p className="mt-2 leading-relaxed">
                {a.name}
                <br />
                {[a.line1, a.line2, a.landmark].filter(Boolean).join(', ')}
                <br />
                {a.city}, {a.state} {a.pincode}
                {a.phone && (
                  <>
                    <br />
                    {a.phone}
                  </>
                )}
              </p>
            </div>
          )}
          {(order.courier || order.trackingNumber) && (
            <div>
              <h3 className="text-xs font-semibold tracking-[0.18em] uppercase opacity-60">Shipment</h3>
              <p className="mt-2 leading-relaxed">
                {order.courier}
                {order.trackingNumber && (
                  <span className="block">
                    Tracking number <span className="font-mono">{order.trackingNumber}</span>
                  </span>
                )}
              </p>
            </div>
          )}
          {order.timeline.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold tracking-[0.18em] uppercase opacity-60">Updates</h3>
              <ul className="mt-2 space-y-1">
                {order.timeline.map((t) => (
                  <li key={t.status + t.at}>
                    {STEP_LABEL[t.status] ?? t.status} · <span className="opacity-60">{when(t.at)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(order.orderNote || order.shippingNote) && (
            <p className="rounded-2xl bg-stone-100 p-4 leading-relaxed">
              {[order.orderNote, order.shippingNote].filter(Boolean).join(' ')}
            </p>
          )}
          {order.canCancel && <CancelOrder token={order.token} paid={order.amountPaid > 0} />}
          {!isLocked(config) && (
            <Link href="/shop" className="block underline opacity-70">
              Continue shopping
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
