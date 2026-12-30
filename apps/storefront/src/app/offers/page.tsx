import type { Metadata } from 'next';
import Link from 'next/link';
import { OfferCards } from '@/components/Offers';
import { PrivateGate } from '@/components/private/PrivateGate';
import { getStoreApi, getStoreConfig, isLocked } from '@/lib/store';

export const metadata: Metadata = { title: 'Offers' };

/** Every running sale and public coupon code of the brand. */
export default async function OffersPage() {
  const config = await getStoreConfig();
  if (!config) return null;
  if (isLocked(config)) return <PrivateGate config={config} next="/offers" />;
  const offers = await (await getStoreApi()).store.offers();
  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-xs font-semibold tracking-[0.3em] text-brand uppercase">{config.name}</p>
      <h1 className="mt-2 font-display text-4xl font-light sm:text-5xl">Offers</h1>
      {offers.length ? (
        <div className="mt-10">
          <OfferCards offers={offers} />
        </div>
      ) : (
        <p className="mt-10 opacity-70">
          No offers running right now.{' '}
          <Link href="/shop" className="text-brand underline">
            Browse the collection
          </Link>
        </p>
      )}
    </div>
  );
}
