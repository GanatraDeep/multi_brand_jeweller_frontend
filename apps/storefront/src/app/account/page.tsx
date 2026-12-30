import type { Metadata } from 'next';
import Link from 'next/link';
import { AccessNote, PrivateGate } from '@/components/private/PrivateGate';
import { getCustomerApi, getStoreConfig, isLocked, isPrivate } from '@/lib/store';
import { inr } from '@/lib/storeClient';
import { SignIn } from './SignIn';

export const metadata: Metadata = { title: 'Your account', robots: { index: false } };

const STATUS: Record<string, string> = {
  CREATED: 'Placed',
  PROCESSING: 'Preparing',
  VERIFIED: 'Confirmed',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

const REQUEST_STATUS = { PENDING: 'Waiting for approval', ACCEPTED: 'Accepted', REJECTED: 'Not accepted' } as const;

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; with?: string }>;
}) {
  const config = await getStoreConfig();
  if (!config) return null;
  const params = await searchParams;
  const next = params.next;
  const safeNext = next?.startsWith('/') && !next.startsWith('//') ? next : '/account';
  const { signedIn, api } = await getCustomerApi();
  const account = signedIn ? await api.store.account().catch(() => null) : null;
  const access = isPrivate(config) ? await api.store.access() : null;

  // A private brand: signing in and asking for access are one step.
  if (!account && isLocked(config))
    return <PrivateGate config={config} next={next ? safeNext : '/shop'} startWithId={params.with === 'id'} />;

  if (!account)
    return (
      <div className="mx-auto max-w-md px-4 py-16 sm:py-24">
        <h1 className="font-display text-4xl font-light">Sign in</h1>
        <p className="mt-2 mb-8 opacity-70">See your orders and check out faster. No password needed.</p>
        <SignIn next={safeNext} loginId={!!access} startWithId={params.with === 'id'} />
      </div>
    );

  const c = account.customer;
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.3em] text-brand uppercase">Your account</p>
          <h1 className="mt-2 font-display text-4xl font-light">Hello, {c.name}</h1>
          <p className="mt-1 opacity-70">{[c.email, c.phone].filter(Boolean).join(' · ')}</p>
        </div>
        <form action="/api/account/sign-out" method="post">
          <button type="submit" className="text-sm underline opacity-70 hover:opacity-100">
            Sign out
          </button>
        </form>
      </div>

      {access &&
        (access.open ? <AccessNote access={access} /> : <PrivateGate config={config} next="/account" inAccount />)}

      {!!account.requests?.length && (
        <>
          <h2 className="mt-12 font-display text-2xl">Order requests</h2>
          <ul className="mt-4 divide-y divide-stone-200 border-y border-stone-200">
            {account.requests.map((r) => (
              <li key={r.number}>
                <Link
                  href={`/requests/${r.token}`}
                  className="flex items-center justify-between gap-4 py-4 hover:bg-stone-50"
                >
                  <span className="min-w-0">
                    <span className="block font-medium">
                      {r.number}{' '}
                      <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-normal">
                        {REQUEST_STATUS[r.status]}
                      </span>
                    </span>
                    <span className="block text-sm opacity-60">
                      {day(r.createdAt)} · {r.pieces} pieces of {r.designs} {r.designs === 1 ? 'design' : 'designs'}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">{inr(r.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-12 font-display text-2xl">Your orders</h2>
      {account.orders.length === 0 ? (
        <p className="mt-4 opacity-70">
          No orders yet.{' '}
          {!isLocked(config) && (
            <Link href="/shop" className="text-brand underline">
              Start shopping
            </Link>
          )}
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-stone-200 border-y border-stone-200">
          {account.orders.map((o) => (
            <li key={o.number}>
              <Link
                href={o.token ? `/orders/${o.token}` : '#'}
                className="flex items-center justify-between gap-4 py-4 hover:bg-stone-50"
              >
                <span className="min-w-0">
                  <span className="block font-medium">
                    {o.number}{' '}
                    <span className="ml-2 rounded-full bg-stone-100 px-2 py-0.5 text-xs font-normal">
                      {STATUS[o.status] ?? o.status}
                    </span>
                    {o.paymentStatus !== 'PAID' && o.status !== 'CANCELLED' && (
                      <span className="ml-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-normal text-amber-800">
                        Payment due
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-sm opacity-60">
                    {day(o.placedAt)} · {o.items.join(', ')}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{inr(o.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
