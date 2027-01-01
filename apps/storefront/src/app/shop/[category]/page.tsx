import type { Metadata } from 'next';
import { type ShopParams, ShopListing } from '@/components/ShopListing';
import { getStoreApi, getStoreConfig, isLocked } from '@/lib/store';

type Params = Promise<{ category: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const slug = (await params).category;
  const config = await getStoreConfig();
  if (!config || isLocked(config)) return { title: 'Shop' };
  const c = (await (await getStoreApi()).store.categories()).find((x) => x.slug === slug);
  return { title: c?.name ?? 'Shop' };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<ShopParams>;
}) {
  return <ShopListing category={(await params).category} params={await searchParams} />;
}
