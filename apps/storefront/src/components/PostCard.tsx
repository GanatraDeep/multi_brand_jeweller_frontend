import type { PublicPostCard } from '@jeweller/api';
import Link from 'next/link';

export const postDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

/** A blog post teaser: cover, date, title and excerpt. */
export function PostCard({ post, large }: { post: PublicPostCard; large?: boolean }) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      className={`group block ${large ? 'md:grid md:grid-cols-2 md:items-center md:gap-10' : ''}`}
    >
      <div className="aspect-[16/10] overflow-hidden rounded-store bg-brand-soft">
        {post.coverUrl ? (
          <img
            src={post.coverUrl}
            alt=""
            loading="lazy"
            className="size-full object-cover transition duration-700 group-hover:scale-105"
          />
        ) : (
          <div className="flex size-full items-center justify-center font-display text-4xl text-brand/40">
            {post.title.slice(0, 1)}
          </div>
        )}
      </div>
      <div className={large ? 'mt-5 md:mt-0' : 'mt-4'}>
        <p className="text-xs font-semibold tracking-[0.2em] text-brand uppercase">
          {post.tags[0] ? `${post.tags[0]} · ` : ''}
          {postDate(post.publishedAt)}
        </p>
        <h3
          className={`mt-2 font-display leading-snug group-hover:underline ${large ? 'text-3xl sm:text-4xl' : 'text-xl'}`}
        >
          {post.title}
        </h3>
        {post.excerpt && (
          <p className={`mt-2 line-clamp-3 opacity-70 ${large ? 'text-lg' : 'text-sm'}`}>{post.excerpt}</p>
        )}
        {large && <span className="mt-4 inline-block text-sm font-medium text-brand">Read the story →</span>}
      </div>
    </Link>
  );
}
