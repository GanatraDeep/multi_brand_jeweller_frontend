import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Sections } from '@/components/sections/Sections';
import { getStoreApi, getStoreConfig } from '@/lib/store';

export async function generateMetadata(): Promise<Metadata> {
  try {
    const page = await (await getStoreApi()).store.page('home');
    return { title: page.seo.title ? { absolute: page.seo.title } : undefined, description: page.seo.description };
  } catch {
    return {};
  }
}

type SearchParams = Promise<{ category?: string; sort?: string; page?: string }>;

/** The home page, built from the sections set in the Storefront studio. */
export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const config = await getStoreConfig();
  if (!config) return null;
  // Old catalogue links (/?category=rings) now live under /shop.
  const params = await searchParams;
  if (params.category) redirect(`/shop/${encodeURIComponent(params.category)}`);
  const page = await (await getStoreApi()).store.page('home');
  return <Sections sections={page.sections} config={config} />;
}
