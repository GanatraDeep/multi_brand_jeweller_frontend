import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PrivateGate } from '@/components/private/PrivateGate';
import { getStoreConfig, isLocked } from '@/lib/store';
import { BagView } from './BagView';

export const metadata: Metadata = { title: 'Your bag', robots: { index: false } };

export default async function BagPage() {
  const config = await getStoreConfig();
  if (!config) return null;
  if (isLocked(config)) return <PrivateGate config={config} next="/bag" />;
  if (!config.checkout.enabled) redirect('/shop');
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="mb-8 font-display text-4xl font-light">Your bag</h1>
      <BagView freeAbove={config.checkout.shipping.freeAbove} minOrder={config.checkout.minOrder} />
    </div>
  );
}
