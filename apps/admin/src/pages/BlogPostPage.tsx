import type { BlogPostInput } from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bold,
  ExternalLink,
  Heading2,
  ImagePlus,
  Link2,
  List,
  ListOrdered,
  Quote,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { ImageUploader } from '../components/ImageUploader';
import { postState } from '../components/studio/BlogTab';
import { Area, ImageField, Switch, Text } from '../components/studio/fields';
import { MarkdownPreview } from '../components/studio/MarkdownPreview';
import { Badge, Card, cx, ErrorText, Field, PageHeader, Segmented, Skeleton, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { siteUrl } from './StorefrontStudioPage';

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);

/** ISO → value for <input type="datetime-local"> in the browser's time zone. */
const toLocalInput = (iso: string | null | undefined) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const empty = (author: string): BlogPostInput => ({
  title: '',
  slug: '',
  excerpt: '',
  coverUrl: null,
  body: '',
  tags: [],
  author,
  productSkus: [],
  seo: {},
  isPublished: false,
  publishedAt: null,
});

/** Write or edit one blog post of a brand's website. */
export function BlogPostPage() {
  const { id: storefrontId, postId } = useParams();
  const isNew = postId === 'new';
  const { storefronts, me } = useSession();
  const sf = storefronts.find((s) => s.id === storefrontId);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const postQ = useQuery({
    queryKey: ['studio-post', storefrontId, postId],
    queryFn: () => api.storefronts.post(storefrontId!, postId!),
    enabled: !!storefrontId && !isNew,
  });
  const saved = useMemo<BlogPostInput | null>(() => {
    if (isNew) return empty(me.name);
    const p = postQ.data;
    if (!p) return null;
    return {
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt,
      coverUrl: p.coverUrl,
      body: p.body,
      tags: p.tags,
      author: p.author,
      productSkus: p.productSkus,
      seo: p.seo,
      isPublished: p.isPublished,
      publishedAt: p.publishedAt,
    };
  }, [isNew, postQ.data, me.name]);
  const [draft, setDraft] = useState<BlogPostInput | null>(null);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  useEffect(() => {
    if (saved) setDraft(structuredClone(saved));
  }, [saved]);
  const dirty = !!draft && !!saved && JSON.stringify(draft) !== JSON.stringify(saved);
  const set = (patch: Partial<BlogPostInput>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  const refresh = () => qc.invalidateQueries({ queryKey: ['studio-posts', storefrontId] });
  const save = useMutation({
    mutationFn: (override?: Partial<BlogPostInput>) => {
      const body = { ...draft!, ...override, slug: draft!.slug || slugify(draft!.title) };
      return isNew
        ? api.storefronts.createPost(storefrontId!, body)
        : api.storefronts.updatePost(storefrontId!, postId!, body);
    },
    onSuccess: (p) => {
      void refresh();
      qc.setQueryData(['studio-post', storefrontId, p.id], p);
      const state = postState(p);
      toast.success(
        state.label === 'Live'
          ? 'Post saved. It is live now.'
          : state.label === 'Draft'
            ? 'Draft saved'
            : `Saved. ${state.label}.`,
      );
      if (isNew) navigate(`/storefronts/${storefrontId}/blog/${p.id}`, { replace: true });
    },
  });
  const remove = useMutation({
    mutationFn: () => api.storefronts.removePost(storefrontId!, postId!),
    onSuccess: () => {
      void refresh();
      toast.success('Post deleted');
      navigate(`/storefronts/${storefrontId}/studio?tab=blog`);
    },
  });

  if (!sf || !draft) return <Skeleton className="h-96 w-full" />;
  const url = siteUrl(sf);
  const state = postState({ isPublished: draft.isPublished, publishedAt: draft.publishedAt ?? null });
  const canSave = draft.title.trim().length > 0 && (dirty || isNew);
  const readOnly = !me.isSuperAdmin;

  return (
    <div>
      <Link
        to={`/storefronts/${storefrontId}/studio?tab=blog`}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900"
      >
        <ArrowLeft className="size-4" /> {sf.name} blog
      </Link>
      <PageHeader
        title={isNew ? 'New blog post' : draft.title || 'Untitled post'}
        subtitle={
          <span className="inline-flex items-center gap-2">
            <Badge tone={state.tone}>{state.label}</Badge>
            {!isNew && <span>/blog/{draft.slug}</span>}
          </span>
        }
        actions={
          <>
            {url && !isNew && state.label === 'Live' && (
              <a className="btn-secondary" href={`${url}/blog/${saved?.slug}`} target="_blank" rel="noreferrer">
                View <ExternalLink className="size-3.5" />
              </a>
            )}
            {!readOnly && !draft.isPublished && (
              <button
                type="button"
                className="btn-secondary"
                disabled={!canSave || save.isPending}
                onClick={() => save.mutate(undefined)}
              >
                Save draft
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                className="btn-gold"
                disabled={(!canSave && draft.isPublished) || !draft.title.trim() || save.isPending}
                onClick={() => {
                  if (!draft.isPublished) set({ isPublished: true });
                  save.mutate(draft.isPublished ? undefined : { isPublished: true });
                }}
              >
                {save.isPending ? <Spinner /> : <Save className="size-4" />}{' '}
                {draft.isPublished ? (dirty || isNew ? 'Save changes' : 'Saved') : 'Publish'}
              </button>
            )}
          </>
        }
      />
      <ErrorText error={save.error ?? postQ.error ?? remove.error} />

      <div className="mt-2 grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <div className="space-y-4">
              <Field label="Title">
                <input
                  className="input h-auto py-2.5 font-display text-2xl"
                  value={draft.title}
                  maxLength={160}
                  placeholder="e.g. 10 Diwali gifts under ₹999"
                  onChange={(e) => {
                    const title = e.target.value;
                    set(slugTouched ? { title } : { title, slug: slugify(title) });
                  }}
                />
              </Field>
              <Area
                label="Short summary"
                hint="Shown on the blog list and in Google results"
                rows={2}
                max={400}
                value={draft.excerpt}
                onChange={(excerpt) => set({ excerpt: excerpt ?? '' })}
              />
            </div>
          </Card>
          <BodyEditor value={draft.body} onChange={(body) => set({ body })} />
          <ProductsPicker skus={draft.productSkus} onChange={(productSkus) => set({ productSkus })} />
        </div>

        <div className="space-y-6">
          <Card title="Publishing">
            <div className="space-y-4">
              <Switch label="Published" checked={draft.isPublished} onChange={(isPublished) => set({ isPublished })} />
              <Field
                label="Publish date"
                hint={
                  draft.publishedAt && new Date(draft.publishedAt) > new Date()
                    ? 'In the future: the post appears on that date.'
                    : 'Leave empty to use the moment you publish. Pick a future date to schedule it.'
                }
              >
                <input
                  type="datetime-local"
                  className="input"
                  value={toLocalInput(draft.publishedAt)}
                  onChange={(e) => set({ publishedAt: e.target.value ? new Date(e.target.value).toISOString() : null })}
                />
              </Field>
              <Text
                label="Address"
                hint={`/blog/${draft.slug || slugify(draft.title) || '…'}`}
                value={draft.slug}
                onChange={(v) => {
                  setSlugTouched(true);
                  set({ slug: (v ?? '').toLowerCase().replace(/[^a-z0-9-]+/g, '-') });
                }}
                max={120}
              />
              <Text label="Author" value={draft.author} onChange={(author) => set({ author: author ?? '' })} max={80} />
            </div>
          </Card>
          <Card title="Cover image">
            <ImageField
              label="Cover"
              value={draft.coverUrl ?? undefined}
              onChange={(v) => set({ coverUrl: v ?? null })}
            />
          </Card>
          <Card title="Tags">
            <TagsField tags={draft.tags} onChange={(tags) => set({ tags })} />
          </Card>
          <Card title="Search engines (SEO)">
            <div className="space-y-4">
              <Text
                label="Title"
                hint="Leave empty to use the post title"
                value={draft.seo.title}
                onChange={(title) => set({ seo: { ...draft.seo, title } })}
                max={70}
              />
              <Area
                label="Description"
                hint="Leave empty to use the summary"
                rows={3}
                max={170}
                value={draft.seo.description}
                onChange={(description) => set({ seo: { ...draft.seo, description } })}
              />
            </div>
          </Card>
          {!isNew && !readOnly && (
            <button
              type="button"
              className="btn-ghost text-rose-700"
              disabled={remove.isPending}
              onClick={() => {
                if (window.confirm(`Delete "${draft.title}"? This cannot be undone.`)) remove.mutate();
              }}
            >
              <Trash2 className="size-4" /> Delete this post
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Article text with a small formatting toolbar, image upload and a preview. */
function BodyEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [addingImage, setAddingImage] = useState(false);

  /** Wraps the selection, or inserts a block on its own lines. */
  const apply = (fn: (selected: string) => { text: string; block?: boolean }) => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const { text, block } = fn(value.slice(start, end));
    let before = value.slice(0, start);
    let after = value.slice(end);
    if (block) {
      if (before && !before.endsWith('\n\n')) before = before.replace(/\n?$/, '\n\n');
      if (after && !after.startsWith('\n\n')) after = `\n\n${after.replace(/^\n/, '')}`;
    }
    onChange(before + text + after);
    requestAnimationFrame(() => {
      el?.focus();
      const pos = before.length + text.length;
      el?.setSelectionRange(pos, pos);
    });
  };
  const lines = (prefix: (i: number) => string, fallback: string) => (s: string) => ({
    text: (s || fallback)
      .split('\n')
      .map((l, i) => `${prefix(i)}${l.replace(/^(- |\d+\. |> )/, '')}`)
      .join('\n'),
    block: true,
  });

  const tools: { label: string; icon: ReactNode; run: () => void }[] = [
    {
      label: 'Heading',
      icon: <Heading2 className="size-4" />,
      run: () => apply((s) => ({ text: `## ${s || 'Heading'}`, block: true })),
    },
    {
      label: 'Bold',
      icon: <Bold className="size-4" />,
      run: () => apply((s) => ({ text: `**${s || 'bold text'}**` })),
    },
    {
      label: 'Link',
      icon: <Link2 className="size-4" />,
      run: () => {
        const href = window.prompt('Link to (e.g. /shop/earrings or https://…)');
        if (href) apply((s) => ({ text: `[${s || 'link text'}](${href.trim()})` }));
      },
    },
    { label: 'Bullet list', icon: <List className="size-4" />, run: () => apply(lines(() => '- ', 'List item')) },
    {
      label: 'Numbered list',
      icon: <ListOrdered className="size-4" />,
      run: () => apply(lines((i) => `${i + 1}. `, 'First step')),
    },
    { label: 'Quote', icon: <Quote className="size-4" />, run: () => apply(lines(() => '> ', 'A line worth quoting')) },
    { label: 'Image', icon: <ImagePlus className="size-4" />, run: () => setAddingImage((v) => !v) },
  ];

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {tools.map((t) => (
            <button
              key={t.label}
              type="button"
              title={t.label}
              aria-label={t.label}
              disabled={mode === 'preview'}
              onClick={t.run}
              className={cx(
                'flex size-9 items-center justify-center rounded-lg border border-ink-200 text-ink-600 transition hover:bg-ink-50 hover:text-ink-900 disabled:opacity-40',
                t.label === 'Image' && addingImage && 'border-gold-400 bg-gold-50 text-ink-900',
              )}
            >
              {t.icon}
            </button>
          ))}
        </div>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'write', label: 'Write' },
            { value: 'preview', label: 'Preview' },
          ]}
        />
      </div>
      {addingImage && mode === 'write' && (
        <div className="mb-3 rounded-xl border border-dashed border-ink-200 p-3">
          <ImageUploader
            multiple={false}
            compact
            onAdded={(urls) => {
              const caption = window.prompt('Caption under the picture (optional)') ?? '';
              apply(() => ({ text: urls.map((u) => `![${caption}](${u})`).join('\n\n'), block: true }));
              setAddingImage(false);
            }}
          />
        </div>
      )}
      {mode === 'write' ? (
        <textarea
          ref={ref}
          aria-label="Article"
          className="input min-h-[420px] py-3 font-[inherit] text-[15px] leading-relaxed"
          value={value}
          maxLength={100000}
          placeholder={'Start writing…\n\nUse the buttons above for headings, lists, quotes, links and pictures.'}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <div className="min-h-[420px] rounded-xl border border-ink-100 bg-white p-5">
          <MarkdownPreview text={value} />
        </div>
      )}
      <p className="mt-2 text-xs text-ink-400">
        {value.split(/\s+/).filter(Boolean).length} words · blank line = new paragraph · ## heading · - list · &gt;
        quote · **bold** · [link](/shop)
      </p>
    </Card>
  );
}

function TagsField({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const [text, setText] = useState('');
  const add = () => {
    const next = text
      .split(',')
      .map((t) => t.trim())
      .filter((t) => t && !tags.some((x) => x.toLowerCase() === t.toLowerCase()));
    if (next.length) onChange([...tags, ...next].slice(0, 12));
    setText('');
  };
  return (
    <div>
      {tags.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {tags.map((t) => (
            <span
              key={t}
              className="inline-flex items-center gap-1 rounded-full bg-gold-50 py-1 pr-1.5 pl-3 text-sm text-ink-800"
            >
              {t}
              <button
                type="button"
                aria-label={`Remove ${t}`}
                className="rounded-full p-0.5 hover:bg-gold-100"
                onClick={() => onChange(tags.filter((x) => x !== t))}
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
      <input
        className="input"
        placeholder="Add a tag and press Enter, e.g. Gifting"
        value={text}
        maxLength={40}
        onChange={(e) => setText(e.target.value)}
        onBlur={add}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            add();
          }
        }}
      />
      <p className="mt-1.5 text-xs text-ink-400">Visitors can filter the blog by tag.</p>
    </div>
  );
}

/** "Shop the story": products listed under the article. */
function ProductsPicker({ skus, onChange }: { skus: string[]; onChange: (s: string[]) => void }) {
  const [search, setSearch] = useState('');
  const results = useQuery({
    queryKey: ['blog-product-search', search],
    queryFn: () => api.products.list({ search, pageSize: 8, status: 'ACTIVE' }),
    enabled: search.trim().length >= 2,
  });
  const picked = useQuery({
    queryKey: ['blog-product-picked', skus.join(',')],
    queryFn: async () => {
      const found = await Promise.all(skus.map((sku) => api.products.list({ search: sku, pageSize: 1 })));
      return new Map(found.flatMap((r) => r.items).map((p) => [p.sku, p]));
    },
    enabled: skus.length > 0,
  });

  return (
    <Card title="Shop the story">
      <p className="-mt-2 mb-4 text-sm text-ink-500">Products shown under the article, in this order. Up to 12.</p>
      {skus.length > 0 && (
        <div className="mb-4 grid gap-2 sm:grid-cols-2">
          {skus.map((sku) => {
            const p = picked.data?.get(sku);
            return (
              <div key={sku} className="flex items-center gap-3 rounded-xl border border-ink-200 p-2">
                <div className="size-12 shrink-0 overflow-hidden rounded-lg bg-ink-100">
                  {p?.images[0] && <img src={p.images[0].url} alt="" className="size-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink-900">{p?.name ?? sku}</p>
                  <p className="text-xs text-ink-500">{sku}</p>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${sku}`}
                  className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-50 hover:text-ink-900"
                  onClick={() => onChange(skus.filter((s) => s !== sku))}
                >
                  <X className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {skus.length < 12 && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-400" />
          <input
            className="input pl-9"
            placeholder="Search products by name or SKU to add"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search.trim().length >= 2 && (
            <div className="absolute inset-x-0 top-full z-10 mt-1 max-h-72 overflow-auto rounded-xl border border-ink-200 bg-white shadow-lg">
              {results.isLoading && <p className="p-3 text-sm text-ink-400">Searching…</p>}
              {results.data?.items.length === 0 && <p className="p-3 text-sm text-ink-400">No products found</p>}
              {results.data?.items.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={skus.includes(p.sku)}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-ink-50 disabled:opacity-40"
                  onClick={() => {
                    onChange([...skus, p.sku]);
                    setSearch('');
                  }}
                >
                  <div className="size-9 shrink-0 overflow-hidden rounded-md bg-ink-100">
                    {p.images[0] && <img src={p.images[0].url} alt="" className="size-full object-cover" />}
                  </div>
                  <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                  <span className="text-xs text-ink-400">{p.sku}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
