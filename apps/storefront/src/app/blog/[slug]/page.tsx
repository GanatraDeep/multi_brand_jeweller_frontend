import { ApiError } from '@jeweller/api';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PostCard, postDate } from '@/components/PostCard';
import { ProductCard } from '@/components/ProductCard';
import { Markdown } from '@/lib/markdown';
import { getStoreApi, getStoreConfig, isB2B } from '@/lib/store';

type Params = Promise<{ slug: string }>;

async function load(slug: string) {
  try {
    return await (await getStoreApi()).store.post(slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const post = await load((await params).slug);
  const image = post.seo.imageUrl || post.coverUrl;
  return {
    title: post.seo.title || post.title,
    description: post.seo.description || post.excerpt || undefined,
    openGraph: { type: 'article', publishedTime: post.publishedAt, images: image ? [image] : undefined },
  };
}

/** One blog story, with the products it mentions and related stories. */
export default async function BlogPostPage({ params }: { params: Params }) {
  const config = await getStoreConfig();
  if (!config) return null;
  const post = await load((await params).slug);
  const api = await getStoreApi();
  const products = post.productSkus.length
    ? (await api.store.products({ skus: post.productSkus.join(','), pageSize: post.productSkus.length })).items
    : [];
  const order = new Map(post.productSkus.map((s, i) => [s, i]));
  products.sort((a, b) => (order.get(a.sku) ?? 99) - (order.get(b.sku) ?? 99));
  const words = post.body.split(/\s+/).filter(Boolean).length;

  return (
    <article>
      <header className="mx-auto max-w-3xl px-4 pt-12 text-center sm:px-6 sm:pt-16">
        <nav className="text-sm opacity-60">
          <Link href="/blog" className="hover:underline">
            Journal
          </Link>
          {post.tags[0] && (
            <>
              {' / '}
              <Link href={`/blog?tag=${encodeURIComponent(post.tags[0])}`} className="hover:underline">
                {post.tags[0]}
              </Link>
            </>
          )}
        </nav>
        <h1 className="mt-4 font-display text-4xl leading-tight font-light sm:text-5xl">{post.title}</h1>
        {post.excerpt && <p className="mx-auto mt-4 max-w-2xl text-lg opacity-70">{post.excerpt}</p>}
        <p className="mt-5 text-xs font-semibold tracking-[0.2em] text-brand uppercase">
          {[post.author, postDate(post.publishedAt), `${Math.max(1, Math.round(words / 200))} min read`]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </header>
      {post.coverUrl && (
        <div className="mx-auto mt-10 max-w-5xl px-4 sm:px-6">
          <img src={post.coverUrl} alt="" className="aspect-[16/9] w-full rounded-store object-cover" />
        </div>
      )}
      <div className="prose-store mx-auto mt-10 max-w-2xl px-4 text-lg sm:px-6">
        <Markdown text={post.body} />
      </div>
      {post.tags.length > 0 && (
        <div className="mx-auto mt-8 flex max-w-2xl flex-wrap gap-2 px-4 sm:px-6">
          {post.tags.map((t) => (
            <Link
              key={t}
              href={`/blog?tag=${encodeURIComponent(t)}`}
              className="rounded-full border border-stone-300 px-3 py-1 text-sm hover:border-brand"
            >
              #{t}
            </Link>
          ))}
        </div>
      )}

      {products.length > 0 && (
        <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
          <h2 className="font-display text-3xl font-light">Shop the story</h2>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.sku} product={p} showMoq={isB2B(config)} design={config.theme} />
            ))}
          </div>
        </section>
      )}

      {post.related.length > 0 && (
        <section className="mx-auto mt-16 max-w-7xl border-t border-stone-200 px-4 pt-12 sm:px-6">
          <h2 className="font-display text-3xl font-light">Keep reading</h2>
          <div className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {post.related.map((p) => (
              <PostCard key={p.slug} post={p} />
            ))}
          </div>
        </section>
      )}
      <div className="h-16" />
    </article>
  );
}
