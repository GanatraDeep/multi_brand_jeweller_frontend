'use client';

import {
  type CheckoutInput,
  INDIAN_STATES,
  type OrderRequestInput,
  type PayMethod,
  type PlacedOrder,
  type PublicCheckout,
  type StoreOrder,
  type StoreOrderRequest,
} from '@jeweller/api';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { useBag } from '@/components/bag/BagProvider';
import { CouponBox } from '@/components/bag/CouponBox';
import { Summary } from '@/components/bag/Summary';
import { useQuote } from '@/components/bag/useQuote';
import { payWithRazorpay } from '@/lib/razorpay';
import { inr, storeFetch } from '@/lib/storeClient';

const METHODS: Record<PayMethod, { title: string; note: string }> = {
  RAZORPAY: { title: 'Pay online', note: 'UPI apps, cards, net banking and wallets, through Razorpay' },
  UPI: { title: 'UPI transfer', note: 'Pay to our UPI id after placing the order' },
  BANK: { title: 'Bank transfer', note: 'Our account details are shown after you place the order' },
  COD: { title: 'Cash on delivery', note: 'Pay when your order arrives' },
};

function Input({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold tracking-wide opacity-70">{label}</span>
      {children}
    </label>
  );
}
const field =
  'h-12 w-full rounded-xl border border-stone-300 bg-white px-4 text-[15px] outline-none focus:border-brand';

export interface Prefill {
  name: string;
  email: string;
  phone: string;
  businessName?: string;
}

export function CheckoutForm({
  checkout,
  brand,
  color,
  prefill,
  requestOnly,
}: {
  checkout: PublicCheckout;
  brand: string;
  color: string;
  prefill: Prefill | null;
  /** A private store: the bag goes to the brand as a request, and payment is settled after it is accepted. */
  requestOnly?: boolean;
}) {
  const bag = useBag();
  const router = useRouter();
  const [method, setMethod] = useState<PayMethod | undefined>(checkout.methods[0]);
  const { advanceMethods, advanceType, advanceValue } = checkout.cod;
  const [advanceMethod, setAdvanceMethod] = useState<PayMethod | undefined>(advanceMethods[0]);
  const [contact, setContact] = useState({
    name: prefill?.name ?? '',
    email: prefill?.email ?? '',
    phone: prefill?.phone ?? '',
  });
  const [businessName, setBusinessName] = useState(prefill?.businessName ?? '');
  const [address, setAddress] = useState({ line1: '', line2: '', landmark: '', city: '', state: '', pincode: '' });
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email) ? contact.email : undefined;
  const { quote, loading } = useQuote(bag.items, bag.code, method, bag.ready, validEmail);

  if (!bag.ready) return <div className="h-96 animate-pulse rounded-3xl bg-stone-100" />;
  if (!bag.items.length)
    return (
      <div className="py-16 text-center">
        <p className="font-display text-3xl font-light">Your bag is empty</p>
        <Link href="/shop" className="btn-store mt-8">
          Start shopping
        </Link>
      </div>
    );

  const codBlocked = method === 'COD' && checkout.cod.maxOrder !== null && (quote?.total ?? 0) > checkout.cod.maxOrder;

  const advance = method === 'COD' ? (quote?.advance ?? 0) : 0;
  const payOnline = method === 'RAZORPAY' || (advance > 0 && advanceMethod === 'RAZORPAY');

  const place = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const order = {
      items: bag.items.map((i) => ({ sku: i.sku, quantity: i.quantity })),
      code: quote?.coupon?.status === 'applied' ? bag.code : null,
      address: {
        line1: address.line1,
        line2: address.line2 || undefined,
        landmark: address.landmark || undefined,
        city: address.city,
        state: address.state,
        pincode: address.pincode,
      },
      note: note || undefined,
      cartToken: bag.token ?? undefined,
    };
    try {
      if (requestOnly) {
        const body: OrderRequestInput = {
          ...order,
          contact: {
            name: contact.name,
            phone: contact.phone,
            email: contact.email || undefined,
            businessName: businessName || undefined,
          },
        };
        const sent = await storeFetch<StoreOrderRequest>('order-requests', { body });
        bag.clear();
        router.push(`/requests/${sent.token}?placed=1`);
        return;
      }
      const body: CheckoutInput = {
        ...order,
        paymentMethod: method!,
        advanceMethod: advance > 0 ? advanceMethod : undefined,
        contact,
      };
      const placed = await storeFetch<PlacedOrder>('checkout', { body });
      bag.clear();
      if (placed.razorpay) {
        const result = await payWithRazorpay({
          keyId: placed.razorpay.keyId,
          orderId: placed.razorpay.orderId,
          amount: placed.razorpay.amount,
          name: brand,
          description: `Order ${placed.order.number}`,
          color,
          prefill: placed.razorpay.prefill,
        }).catch(() => null);
        if (result) {
          await storeFetch<StoreOrder>(`orders/${placed.order.token}/razorpay`, { body: result }).catch(() => null);
        }
      }
      router.push(`/orders/${placed.order.token}?placed=1`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={place} className="grid gap-10 lg:grid-cols-[1fr_400px]">
      <div className="space-y-10">
        <section>
          <h2 className="font-display text-2xl">Contact</h2>
          {!prefill && !requestOnly && (
            <p className="mt-1 text-sm opacity-70">
              Have an account?{' '}
              <Link href="/account?next=/checkout" className="text-brand underline">
                Sign in
              </Link>{' '}
              to fill this in.
            </p>
          )}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Input label="Full name">
              <input
                required
                minLength={2}
                autoComplete="name"
                className={field}
                value={contact.name}
                onChange={(e) => setContact({ ...contact, name: e.target.value })}
              />
            </Input>
            <Input label="Mobile number">
              <input
                required
                type="tel"
                autoComplete="tel"
                pattern="\+?[0-9 ]{9,16}"
                className={field}
                value={contact.phone}
                onChange={(e) => setContact({ ...contact, phone: e.target.value })}
              />
            </Input>
            <Input label={requestOnly ? 'Email (optional)' : 'Email'}>
              <input
                required={!requestOnly}
                type="email"
                autoComplete="email"
                className={`${field} sm:col-span-2`}
                value={contact.email}
                onChange={(e) => setContact({ ...contact, email: e.target.value })}
              />
            </Input>
            {requestOnly && (
              <Input label="Business name (optional)">
                <input
                  autoComplete="organization"
                  maxLength={120}
                  className={field}
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                />
              </Input>
            )}
          </div>
        </section>

        <section>
          <h2 className="font-display text-2xl">Delivery address</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Input label="House, building, street">
                <input
                  required
                  minLength={3}
                  autoComplete="address-line1"
                  className={field}
                  value={address.line1}
                  onChange={(e) => setAddress({ ...address, line1: e.target.value })}
                />
              </Input>
            </div>
            <Input label="Area (optional)">
              <input
                autoComplete="address-line2"
                className={field}
                value={address.line2}
                onChange={(e) => setAddress({ ...address, line2: e.target.value })}
              />
            </Input>
            <Input label="Landmark (optional)">
              <input
                className={field}
                value={address.landmark}
                onChange={(e) => setAddress({ ...address, landmark: e.target.value })}
              />
            </Input>
            <Input label="City">
              <input
                required
                autoComplete="address-level2"
                className={field}
                value={address.city}
                onChange={(e) => setAddress({ ...address, city: e.target.value })}
              />
            </Input>
            <Input label="PIN code">
              <input
                required
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="postal-code"
                className={field}
                value={address.pincode}
                onChange={(e) => setAddress({ ...address, pincode: e.target.value.replace(/\D/g, '') })}
              />
            </Input>
            <div className="sm:col-span-2">
              <Input label="State">
                <select
                  required
                  autoComplete="address-level1"
                  className={field}
                  value={address.state}
                  onChange={(e) => setAddress({ ...address, state: e.target.value })}
                >
                  <option value="">Choose a state</option>
                  {INDIAN_STATES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Input>
            </div>
          </div>
          {checkout.shipping.note && <p className="mt-3 text-sm opacity-70">{checkout.shipping.note}</p>}
        </section>

        <section>
          <h2 className="font-display text-2xl">{requestOnly ? 'Anything else' : 'Payment'}</h2>
          <div className={requestOnly ? 'hidden' : 'mt-5 space-y-3'} role="radiogroup" aria-label="Payment method">
            {checkout.methods.map((m) => (
              <label
                key={m}
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${method === m ? 'border-brand bg-brand-soft/50 ring-1 ring-brand' : 'border-stone-300 bg-white hover:border-stone-400'}`}
              >
                <input
                  type="radio"
                  name="method"
                  className="mt-1 accent-[var(--brand-primary)]"
                  checked={method === m}
                  onChange={() => setMethod(m)}
                />
                <span>
                  <span className="block font-medium">
                    {METHODS[m].title}
                    {m === 'COD' && checkout.cod.fee > 0 && (
                      <span className="font-normal opacity-70"> (+{inr(checkout.cod.fee)})</span>
                    )}
                  </span>
                  <span className="block text-sm opacity-70">
                    {m === 'COD' && advanceType !== 'NONE'
                      ? `Pay ${advanceType === 'PERCENT' ? `${advanceValue}%` : inr(advanceValue)} now and the rest when your order arrives`
                      : METHODS[m].note}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {method === 'COD' && advanceMethods.length > 0 && (
            <fieldset className="mt-4 rounded-2xl bg-stone-100 p-4">
              <legend className="sr-only">How to pay the advance</legend>
              <p className="text-sm font-medium">Pay the advance{advance > 0 ? ` of ${inr(advance)}` : ''} by</p>
              <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
                {advanceMethods.map((m) => (
                  <label key={m} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="advance"
                      className="accent-[var(--brand-primary)]"
                      checked={advanceMethod === m}
                      onChange={() => setAdvanceMethod(m)}
                    />
                    {METHODS[m].title}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {codBlocked && (
            <p className="mt-3 text-sm text-red-600">
              Cash on delivery is available on orders up to {inr(checkout.cod.maxOrder!)}.
            </p>
          )}
          <div className="mt-6">
            <Input label="Note for us (optional)">
              <textarea
                rows={2}
                maxLength={500}
                className={`${field} h-auto py-3`}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Input>
          </div>
        </section>
      </div>

      <aside className="space-y-5 self-start rounded-3xl border border-stone-200 bg-white p-6 lg:sticky lg:top-28">
        <h2 className="font-display text-2xl">Your order</h2>
        <ul className="space-y-3">
          {bag.items.map((i) => (
            <li key={i.sku} className="flex items-center gap-3 text-sm">
              <span className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-brand-soft">
                {i.imageUrl && <img src={i.imageUrl} alt="" className="size-full object-cover" />}
                <span className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-stone-900 text-[10px] text-white">
                  {i.quantity}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{i.name}</span>
                {i.variant && <span className="block text-xs opacity-60">{i.variant}</span>}
              </span>
              <span className="tabular-nums">
                {inr(quote?.lines.find((l) => l.sku === i.sku)?.lineTotal ?? i.price * i.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <CouponBox code={bag.code} onChange={bag.setCode} quote={quote} />
        <Summary quote={quote} loading={loading} />
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={busy || !quote || codBlocked}
          className="btn-store h-14 w-full disabled:opacity-50"
        >
          {requestOnly
            ? busy
              ? 'Sending…'
              : 'Send order request'
            : busy
              ? 'Placing your order…'
              : payOnline
                ? `Pay ${quote ? inr(advance || quote.total) : ''}`
                : 'Place order'}
        </button>
        <p className="text-center text-xs opacity-60">
          {requestOnly
            ? `You pay nothing now. ${brand} checks your request and tells you how to pay.`
            : 'By placing the order you agree to our terms and return policy.'}
        </p>
      </aside>
    </form>
  );
}
