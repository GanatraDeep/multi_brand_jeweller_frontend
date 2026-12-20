import type { Metadata } from 'next';
import Link from 'next/link';
import { PostCard } from '@/components/PostCard';
import { getStoreApi, getStoreConfig } from '@/lib/store';

type Search = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  const tag = one((await searchParams).tag);
  const config = await getStoreConfig();
  return {
    title: tag ? `${tag} · Journal` : 'Journal',
    description: config ? `Stories, styling notes and news from ${config.name}.` : undefined,
  };
}

/** The brand's blog: newest story first and large, the rest in a grid, filterable by tag. */
export default async function BlogPage({ searchParams }: { searchParams: Search }) {
  const config = await getStoreConfig();
  if (!config) return null;
  const sp = await searchParams;
  const tag = one(sp.tag);
  const page = Math.max(1, Number(one(sp.page)) || 1);
  const blog = await (await getStoreApi()).store.blog({ tag, page, pageSize: 13 });
  const pages = Math.ceil(blog.total / blog.pageSize);
  const [lead, ...rest] = page === 1 ? blog.items : [undefined, ...blog.items];
  const href = (p: { tag?: string; page?: number }) => {
    const q = new URLSearchParams();
    if (p.tag) q.set('tag', p.tag);
    if (p.page && p.page > 1) q.set('page', String(p.page));
    const s = q.toString();
    return s ? `/blog?${s}` : '/blog';
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-xs font-semibold tracking-[0.3em] text-brand uppercase">{config.name}</p>
      <h1 className="mt-2 font-display text-4xl font-light sm:text-5xl">{tag ?? 'Journal'}</h1>
      {blog.tags.length > 0 && (
        <nav className="no-scrollbar mt-6 flex gap-2 overflow-x-auto" aria-label="Topics">
          {[{ name: 'All stories', value: undefined }, ...blog.tags.map((t) => ({ name: t.name, value: t.name }))].map(
            (t) => (
              <Link
                key={t.name}
                href={href({ tag: t.value })}
                className={`shrink-0 rounded-full border px-4 py-1.5 text-sm transition ${
                  t.value === tag ? 'border-brand bg-brand text-white' : 'border-stone-300 hover:border-brand'
                }`}
              >
                {t.name}
              </Link>
            ),
          )}
        </nav>
      )}

      {blog.items.length === 0 ? (
        <p className="mt-16 text-center opacity-60">No stories here yet. Check back soon.</p>
      ) : (
        <>
          {lead && (
            <div className="mt-10 border-b border-stone-200 pb-12">
              <PostCard post={lead} large />
            </div>
          )}
          {rest.length > 0 && (
            <div className="mt-12 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((p) => p && <PostCard key={p.slug} post={p} />)}
            </div>
          )}
        </>
      )}

      {pages > 1 && (
        <nav className="mt-14 flex justify-center gap-2" aria-label="Pages">
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={href({ tag, page: n })}
              className={`flex size-10 items-center justify-center rounded-full border text-sm ${
                n === page ? 'border-brand bg-brand text-white' : 'border-stone-300 hover:border-brand'
              }`}
            >
              {n}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
