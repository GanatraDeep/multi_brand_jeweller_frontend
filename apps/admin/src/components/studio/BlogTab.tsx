import type { BlogPostSummary } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { CalendarClock, ExternalLink, Newspaper, PenLine, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import { Badge, Card, cx, EmptyState, ErrorText, Segmented, Skeleton } from '../ui';

type Status = 'all' | 'published' | 'draft';

/** Where a post stands: draft, scheduled for later, or live. */
export function postState(p: Pick<BlogPostSummary, 'isPublished' | 'publishedAt'>) {
  if (!p.isPublished) return { label: 'Draft', tone: 'warn' as const };
  if (p.publishedAt && new Date(p.publishedAt).getTime() > Date.now())
    return { label: `Scheduled ${formatDate(p.publishedAt)}`, tone: 'info' as const };
  return { label: 'Live', tone: 'good' as const };
}

/** The brand's blog posts, newest first, with search and a draft/published filter. */
export function BlogTab({ storefrontId, siteUrl }: { storefrontId: string; siteUrl: string | null }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<Status>('all');
  const q = useQuery({
    queryKey: ['studio-posts', storefrontId, search, status],
    queryFn: () => api.storefronts.posts(storefrontId, { search: search || undefined, status, pageSize: 100 }),
    placeholderData: (prev) => prev,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
          <input
            className="input pl-9"
            placeholder="Search posts by title or tag"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'all', label: 'All' },
            { value: 'published', label: 'Published' },
            { value: 'draft', label: 'Drafts' },
          ]}
        />
        <Link to={`/storefronts/${storefrontId}/blog/new`} className="btn-gold">
          <Plus className="size-4" /> New post
        </Link>
      </div>
      <ErrorText error={q.error} />
      {!q.data ? (
        <Skeleton className="h-64 w-full" />
      ) : q.data.items.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Newspaper className="size-5" />}
            title={search || status !== 'all' ? 'No posts match' : 'No blog posts yet'}
            action={
              <Link to={`/storefronts/${storefrontId}/blog/new`} className="btn-gold">
                <PenLine className="size-4" /> Write the first post
              </Link>
            }
          >
            Stories, gift guides and styling tips bring visitors from Google and give customers a reason to come back.
          </EmptyState>
        </Card>
      ) : (
        <div className="card divide-y divide-ink-100 overflow-hidden">
          {q.data.items.map((p) => {
            const state = postState(p);
            return (
              <div key={p.id} className="flex items-center gap-4 p-3 sm:p-4">
                <Link
                  to={`/storefronts/${storefrontId}/blog/${p.id}`}
                  className="flex min-w-0 flex-1 items-center gap-4"
                >
                  <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-ink-100">
                    {p.coverUrl ? (
                      <img src={p.coverUrl} alt="" className="size-full object-cover" />
                    ) : (
                      <div className="flex size-full items-center justify-center text-ink-300">
                        <Newspaper className="size-5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink-900">{p.title}</p>
                    <p className="mt-0.5 truncate text-xs text-ink-500">
                      /blog/{p.slug}
                      {p.tags.length > 0 && ` · ${p.tags.join(', ')}`}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-ink-400">
                      {p.publishedAt ? (
                        <>
                          <CalendarClock className="size-3.5" /> {formatDate(p.publishedAt)}
                        </>
                      ) : (
                        `Edited ${formatDate(p.updatedAt)}`
                      )}
                    </p>
                  </div>
                </Link>
                <Badge tone={state.tone}>{state.label}</Badge>
                {siteUrl && state.label === 'Live' && (
                  <a
                    href={`${siteUrl}/blog/${p.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className={cx('hidden text-ink-400 hover:text-ink-900 sm:block')}
                    title="View on the website"
                  >
                    <ExternalLink className="size-4" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
