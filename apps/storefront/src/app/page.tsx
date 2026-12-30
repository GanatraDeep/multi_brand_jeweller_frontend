import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { PrivateGate } from '@/components/private/PrivateGate';
import { Sections } from '@/components/sections/Sections';
import { getStoreApi, getStoreConfig, isLocked } from '@/lib/store';

export async function generateMetadata(): Promise<Metadata> {
  try {
    const page = await (await getStoreApi()).store.page('home');
    return { title: page.seo.title ? { absolute: page.seo.title } : undefined, description: page.seo.description };
  } catch {
    return {};
  }
}

type SearchParams = Promise<{ category?: string; sort?: string; page?: string; link?: string }>;

/** The home page, built from the sections set in the Storefront studio. */
export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const config = await getStoreConfig();
  if (!config) return null;
  // Old catalogue links (/?category=rings) now live under /shop.
  const params = await searchParams;
  if (params.category && !isLocked(config)) redirect(`/shop/${encodeURIComponent(params.category)}`);
  const page = await (await getStoreApi()).store.page('home');
  if (isLocked(config))
    return (
      <>
        <div className="pb-14">
          <PrivateGate config={config} next="/shop" linkEnded={params.link === 'ended'} />
        </div>
        <Sections sections={page.sections} config={config} />
      </>
    );
  return <Sections sections={page.sections} config={config} />;
}
