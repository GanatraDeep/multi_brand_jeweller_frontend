import type { Metadata } from 'next';
import { type ShopParams, ShopListing } from '@/components/ShopListing';

export const metadata: Metadata = { title: 'Shop' };

export default async function ShopPage({ searchParams }: { searchParams: Promise<ShopParams> }) {
  return <ShopListing params={await searchParams} />;
}
