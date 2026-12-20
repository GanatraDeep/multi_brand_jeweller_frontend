import { ApiError } from '@jeweller/api';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Sections } from '@/components/sections/Sections';
import { getStoreApi, getStoreConfig } from '@/lib/store';

type Params = Promise<{ slug: string }>;

async function load(slug: string) {
  if (slug === 'home') notFound();
  try {
    return await (await getStoreApi()).store.page(slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const page = await load((await params).slug);
  return {
    title: page.seo.title || page.title,
    description: page.seo.description,
    openGraph: page.seo.imageUrl ? { images: [page.seo.imageUrl] } : undefined,
  };
}

/** A custom page from the Storefront studio: About, Contact, policies, lookbooks… */
export default async function StorePage({ params }: { params: Params }) {
  const config = await getStoreConfig();
  if (!config) return null;
  const page = await load((await params).slug);
  return <Sections sections={page.sections} config={config} />;
}
