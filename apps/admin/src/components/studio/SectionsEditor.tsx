import type { StoreSection, StoreSectionType } from '@jeweller/api';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Gem,
  Grid3x3,
  HelpCircle,
  Image,
  Images,
  LayoutTemplate,
  type LucideIcon,
  MapPin,
  Newspaper,
  Percent,
  MessageSquareQuote,
  Plus,
  Sparkles,
  Trash2,
  Type,
} from 'lucide-react';
import { useState } from 'react';
import { cx } from '../ui';
import { Area, Choice, ColorField, Grid, IconBtn, ImageField, ListEditor, NumberField, Switch, Text } from './fields';

type Of<T extends StoreSectionType> = Extract<StoreSection, { type: T }>;

const uid = () => Math.random().toString(36).slice(2, 10);

export const SECTION_TYPES: {
  type: StoreSectionType;
  label: string;
  note: string;
  icon: LucideIcon;
  make: () => StoreSection;
}[] = [
  {
    type: 'hero',
    label: 'Hero slider',
    note: 'Big banner slides with text and a button',
    icon: LayoutTemplate,
    make: () => ({
      id: uid(),
      type: 'hero',
      height: 'large',
      autoplaySeconds: 6,
      slides: [{ heading: 'New collection', buttonLabel: 'Shop now', buttonUrl: '/shop', align: 'left', darken: 30 }],
    }),
  },
  {
    type: 'banner',
    label: 'Offer banner',
    note: 'One wide image or colour block that links somewhere',
    icon: Image,
    make: () => ({
      id: uid(),
      type: 'banner',
      heading: 'Festive sale',
      text: 'Up to 30% off',
      buttonLabel: 'Shop the sale',
      buttonUrl: '/shop',
    }),
  },
  {
    type: 'products',
    label: 'Products',
    note: 'New arrivals, a category or hand-picked designs',
    icon: Gem,
    make: () => ({
      id: uid(),
      type: 'products',
      title: 'New arrivals',
      source: 'newest',
      limit: 8,
      layout: 'grid',
      skus: [],
    }),
  },
  {
    type: 'categories',
    label: 'Categories',
    note: 'Tiles or circles linking to each category',
    icon: Grid3x3,
    make: () => ({ id: uid(), type: 'categories', title: 'Shop by category', slugs: [], style: 'tiles' }),
  },
  {
    type: 'features',
    label: 'Highlights',
    note: 'Short selling points such as free shipping',
    icon: Sparkles,
    make: () => ({ id: uid(), type: 'features', items: [{ title: 'Free shipping' }, { title: 'Easy returns' }] }),
  },
  {
    type: 'imageText',
    label: 'Image with text',
    note: 'A picture beside a story or offer',
    icon: Images,
    make: () => ({
      id: uid(),
      type: 'imageText',
      heading: 'Our story',
      body: 'Tell customers what makes your brand special.',
      imageSide: 'left',
    }),
  },
  {
    type: 'text',
    label: 'Text',
    note: 'Headings and paragraphs, for policies and stories',
    icon: Type,
    make: () => ({ id: uid(), type: 'text', heading: 'Heading', body: 'Write here.', align: 'left', width: 'narrow' }),
  },
  {
    type: 'gallery',
    label: 'Gallery',
    note: 'A grid of images, e.g. a lookbook or Instagram',
    icon: Images,
    make: () => ({ id: uid(), type: 'gallery', title: 'Lookbook', columns: 4, images: [] }),
  },
  {
    type: 'testimonials',
    label: 'Reviews',
    note: 'What customers say',
    icon: MessageSquareQuote,
    make: () => ({
      id: uid(),
      type: 'testimonials',
      title: 'Loved by customers',
      items: [{ quote: 'Beautiful finish!', name: 'Priya' }],
    }),
  },
  {
    type: 'faq',
    label: 'Questions',
    note: 'Questions and answers that open on click',
    icon: HelpCircle,
    make: () => ({
      id: uid(),
      type: 'faq',
      title: 'Questions',
      items: [{ q: 'How long does delivery take?', a: '3 to 5 working days.' }],
    }),
  },
  {
    type: 'contact',
    label: 'Contact details',
    note: 'Phone, WhatsApp, email and address from Contact settings',
    icon: MapPin,
    make: () => ({ id: uid(), type: 'contact', title: 'Contact us', showMap: false }),
  },
  {
    type: 'offers',
    label: 'Offers and coupon codes',
    note: 'Running sales and codes from the Offers tab',
    icon: Percent,
    make: () => ({ id: uid(), type: 'offers', title: 'Offers for you' }),
  },
  {
    type: 'posts',
    label: 'Latest blog posts',
    note: 'The newest stories from the Blog tab',
    icon: Newspaper,
    make: () => ({ id: uid(), type: 'posts', title: 'From the journal', limit: 3 }),
  },
];
const META = new Map(SECTION_TYPES.map((t) => [t.type, t]));

function summary(s: StoreSection) {
  switch (s.type) {
    case 'hero':
      return `${s.slides.length} slide${s.slides.length === 1 ? '' : 's'} · ${s.slides[0]?.heading ?? ''}`;
    case 'banner':
    case 'imageText':
    case 'text':
      return s.heading ?? '';
    case 'features':
      return s.items.map((i) => i.title).join(' · ');
    default:
      return 'title' in s ? (s.title ?? '') : '';
  }
}

export interface SectionContext {
  categories: { name: string; slug: string }[];
  /** id of the <datalist> holding site links. */
  linkList: string;
}

/** The ordered list of blocks on a page, with add, reorder, hide, duplicate and delete. */
export function SectionsEditor({
  sections,
  onChange,
  ctx,
}: {
  sections: StoreSection[];
  onChange: (s: StoreSection[]) => void;
  ctx: SectionContext;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const set = (i: number, next: StoreSection) => onChange(sections.map((s, j) => (j === i ? next : s)));
  const move = (i: number, d: number) => {
    const next = [...sections];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x!);
    onChange(next);
  };

  return (
    <div className="space-y-3">
      {sections.map((s, i) => {
        const meta = META.get(s.type);
        const Icon = meta?.icon ?? Type;
        const isOpen = open === s.id;
        const hidden = s.enabled === false;
        return (
          <div
            key={s.id}
            className={cx(
              'rounded-2xl border bg-white transition',
              isOpen ? 'border-gold-300 shadow-card' : 'border-ink-200/80',
              hidden && 'opacity-60',
            )}
          >
            <div className="flex items-center gap-3 p-3">
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
                onClick={() => setOpen(isOpen ? null : s.id)}
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gold-50 text-gold-700">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink-900">
                    {meta?.label ?? s.type}
                    {hidden && <span className="ml-2 text-xs font-normal text-ink-400">Hidden</span>}
                  </span>
                  <span className="block truncate text-xs text-ink-500">{summary(s) || meta?.note}</span>
                </span>
                <ChevronDown
                  className={cx('ml-auto size-4 shrink-0 text-ink-400 transition', isOpen && 'rotate-180')}
                />
              </button>
              <div className="flex shrink-0 gap-1">
                <IconBtn label="Move up" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp className="size-3.5" />
                </IconBtn>
                <IconBtn label="Move down" disabled={i === sections.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown className="size-3.5" />
                </IconBtn>
                <IconBtn label={hidden ? 'Show' : 'Hide'} onClick={() => set(i, { ...s, enabled: hidden })}>
                  {hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                </IconBtn>
                <IconBtn
                  label="Duplicate"
                  onClick={() => {
                    const copy = { ...structuredClone(s), id: uid() };
                    onChange([...sections.slice(0, i + 1), copy, ...sections.slice(i + 1)]);
                  }}
                >
                  <Copy className="size-3.5" />
                </IconBtn>
                <IconBtn label="Delete" danger onClick={() => onChange(sections.filter((_, j) => j !== i))}>
                  <Trash2 className="size-3.5" />
                </IconBtn>
              </div>
            </div>
            {isOpen && (
              <div className="space-y-4 border-t border-ink-100 p-4">
                <SectionFields s={s} set={(next) => set(i, next)} ctx={ctx} />
              </div>
            )}
          </div>
        );
      })}
      {adding ? (
        <div className="rounded-2xl border border-dashed border-gold-300 bg-gold-50/40 p-3">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {SECTION_TYPES.map((t) => (
              <button
                key={t.type}
                type="button"
                onClick={() => {
                  const s = t.make();
                  onChange([...sections, s]);
                  setOpen(s.id);
                  setAdding(false);
                }}
                className="flex items-start gap-3 rounded-xl border border-ink-200 bg-white p-3 text-left transition hover:border-gold-400"
              >
                <t.icon className="mt-0.5 size-4 shrink-0 text-gold-700" />
                <span>
                  <span className="block text-sm font-medium text-ink-900">{t.label}</span>
                  <span className="block text-xs text-ink-500">{t.note}</span>
                </span>
              </button>
            ))}
          </div>
          <button type="button" className="btn-ghost mt-2 h-8 text-xs" onClick={() => setAdding(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" className="btn-secondary w-full border-dashed" onClick={() => setAdding(true)}>
          <Plus className="size-4" /> Add section
        </button>
      )}
    </div>
  );
}

const ALIGN = [
  { value: 'left' as const, label: 'Left' },
  { value: 'center' as const, label: 'Centre' },
  { value: 'right' as const, label: 'Right' },
];

function SectionFields({ s, set, ctx }: { s: StoreSection; set: (s: StoreSection) => void; ctx: SectionContext }) {
  const up = <T extends StoreSection>(patch: Partial<T>) => set({ ...s, ...patch } as StoreSection);
  const link = (label: string, value: string | undefined, onChange: (v: string | undefined) => void) => (
    <Text label={label} value={value} onChange={onChange} list={ctx.linkList} placeholder="/shop or https://…" />
  );

  switch (s.type) {
    case 'hero': {
      const h = s as Of<'hero'>;
      return (
        <>
          <Grid>
            <Choice
              label="Height"
              value={h.height ?? 'large'}
              onChange={(height) => up<Of<'hero'>>({ height })}
              options={[
                { value: 'small', label: 'Small' },
                { value: 'medium', label: 'Medium' },
                { value: 'large', label: 'Large' },
              ]}
            />
            <NumberField
              label="Change slide every (seconds)"
              hint="0 = don't change on its own"
              min={0}
              max={30}
              value={h.autoplaySeconds}
              onChange={(v) => up<Of<'hero'>>({ autoplaySeconds: v ?? 0 })}
            />
          </Grid>
          <ListEditor<Of<'hero'>['slides'][number]>
            items={h.slides}
            onChange={(slides) => up<Of<'hero'>>({ slides })}
            make={() => ({ heading: 'New slide', align: 'left', darken: 30 })}
            addLabel="Add slide"
            max={8}
            title={(sl, i) => `Slide ${i + 1}${sl.heading ? ` · ${sl.heading}` : ''}`}
            render={(sl, setSl) => (
              <div className="space-y-3">
                <Grid>
                  <ImageField
                    label="Image (desktop)"
                    hint="Wide image, about 1920 × 900"
                    value={sl.imageUrl}
                    onChange={(imageUrl) => setSl({ ...sl, imageUrl })}
                  />
                  <ImageField
                    label="Image (phone, optional)"
                    hint="Tall image, about 900 × 1200"
                    value={sl.mobileImageUrl}
                    onChange={(mobileImageUrl) => setSl({ ...sl, mobileImageUrl })}
                  />
                  <Text
                    label="Small line above"
                    value={sl.eyebrow}
                    onChange={(eyebrow) => setSl({ ...sl, eyebrow })}
                    max={60}
                  />
                  <Text
                    label="Heading"
                    value={sl.heading}
                    onChange={(heading) => setSl({ ...sl, heading })}
                    max={120}
                  />
                </Grid>
                <Area label="Text" rows={2} max={300} value={sl.text} onChange={(text) => setSl({ ...sl, text })} />
                <Grid>
                  <Text
                    label="Button text"
                    value={sl.buttonLabel}
                    onChange={(buttonLabel) => setSl({ ...sl, buttonLabel })}
                    max={40}
                  />
                  {link('Button link', sl.buttonUrl, (buttonUrl) => setSl({ ...sl, buttonUrl }))}
                  <Choice
                    label="Text position"
                    value={sl.align ?? 'left'}
                    options={ALIGN}
                    onChange={(align) => setSl({ ...sl, align })}
                  />
                  <NumberField
                    label="Darken image (%)"
                    min={0}
                    max={80}
                    value={sl.darken}
                    onChange={(darken) => setSl({ ...sl, darken })}
                  />
                </Grid>
              </div>
            )}
          />
        </>
      );
    }
    case 'banner': {
      const b = s as Of<'banner'>;
      return (
        <>
          <Grid>
            <ImageField
              label="Image (desktop)"
              value={b.imageUrl}
              onChange={(imageUrl) => up<Of<'banner'>>({ imageUrl })}
              hint="Leave empty for a colour block"
            />
            <ImageField
              label="Image (phone, optional)"
              value={b.mobileImageUrl}
              onChange={(mobileImageUrl) => up<Of<'banner'>>({ mobileImageUrl })}
            />
            <Text label="Heading" value={b.heading} onChange={(heading) => up<Of<'banner'>>({ heading })} max={120} />
            <Text label="Text" value={b.text} onChange={(text) => up<Of<'banner'>>({ text })} max={300} />
            <Text
              label="Button text"
              value={b.buttonLabel}
              onChange={(buttonLabel) => up<Of<'banner'>>({ buttonLabel })}
              max={40}
            />
            {link('Link', b.link ?? b.buttonUrl, (v) => up<Of<'banner'>>({ link: v, buttonUrl: v }))}
          </Grid>
          <div className="max-w-xs">
            <ColorField
              label="Background colour (no image)"
              value={b.background}
              onChange={(background) => up<Of<'banner'>>({ background })}
            />
          </div>
        </>
      );
    }
    case 'products': {
      const p = s as Of<'products'>;
      return (
        <>
          <Grid>
            <Text label="Title" value={p.title} onChange={(title) => up<Of<'products'>>({ title })} max={80} />
            {link('“View all” link', p.viewAllUrl, (viewAllUrl) => up<Of<'products'>>({ viewAllUrl }))}
          </Grid>
          <Choice
            label="Which products"
            value={p.source ?? 'newest'}
            onChange={(source) => up<Of<'products'>>({ source })}
            options={[
              { value: 'newest', label: 'Newest' },
              { value: 'category', label: 'From a category' },
              { value: 'skus', label: 'Hand-picked' },
              { value: 'price_low', label: 'Lowest price' },
              { value: 'price_high', label: 'Highest price' },
            ]}
          />
          {p.source === 'category' && (
            <label className="block">
              <span className="label">Category</span>
              <select
                className="input"
                value={p.category ?? ''}
                onChange={(e) => up<Of<'products'>>({ category: e.target.value || undefined })}
              >
                <option value="">Choose a category</option>
                {ctx.categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {p.source === 'skus' && (
            <Area
              label="Design codes (SKUs)"
              hint="One per line or separated by commas, in the order to show them"
              rows={3}
              value={(p.skus ?? []).join('\n')}
              onChange={(v) =>
                up<Of<'products'>>({
                  skus: (v ?? '')
                    .split(/[\n,]/)
                    .map((x) => x.trim().toUpperCase())
                    .filter(Boolean)
                    .slice(0, 48),
                })
              }
            />
          )}
          <Grid>
            <NumberField
              label="How many"
              min={2}
              max={48}
              value={p.limit}
              onChange={(limit) => up<Of<'products'>>({ limit: limit ?? 8 })}
            />
            <Choice
              label="Layout"
              value={p.layout ?? 'grid'}
              onChange={(layout) => up<Of<'products'>>({ layout })}
              options={[
                { value: 'grid', label: 'Grid' },
                { value: 'carousel', label: 'Sliding row' },
              ]}
            />
          </Grid>
        </>
      );
    }
    case 'categories': {
      const c = s as Of<'categories'>;
      const chosen = new Set(c.slugs ?? []);
      return (
        <>
          <Grid>
            <Text label="Title" value={c.title} onChange={(title) => up<Of<'categories'>>({ title })} max={80} />
            <Choice
              label="Style"
              value={c.style ?? 'tiles'}
              onChange={(style) => up<Of<'categories'>>({ style })}
              options={[
                { value: 'tiles', label: 'Picture tiles' },
                { value: 'circles', label: 'Circles' },
              ]}
            />
          </Grid>
          <div>
            <p className="label mb-1.5">Show</p>
            <p className="mb-2 text-xs text-ink-400">None picked = every category that has products.</p>
            <div className="flex flex-wrap gap-2">
              {ctx.categories.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  aria-pressed={chosen.has(cat.slug)}
                  onClick={() =>
                    up<Of<'categories'>>({
                      slugs: chosen.has(cat.slug)
                        ? (c.slugs ?? []).filter((x) => x !== cat.slug)
                        : [...(c.slugs ?? []), cat.slug],
                    })
                  }
                  className={cx(
                    'rounded-full border px-3 py-1 text-xs font-medium transition',
                    chosen.has(cat.slug)
                      ? 'border-gold-500 bg-gold-50 text-gold-800'
                      : 'border-ink-200 text-ink-500 hover:border-ink-300',
                  )}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        </>
      );
    }
    case 'features': {
      const f = s as Of<'features'>;
      return (
        <>
          <Text
            label="Title (optional)"
            hint="Without a title they show as a slim strip"
            value={f.title}
            onChange={(title) => up<Of<'features'>>({ title })}
            max={80}
          />
          <ListEditor<Of<'features'>['items'][number]>
            items={f.items}
            onChange={(items) => up<Of<'features'>>({ items })}
            make={() => ({ title: 'New point' })}
            addLabel="Add point"
            max={6}
            title={(x) => x.title}
            render={(x, setX) => (
              <Grid>
                <Text label="Point" value={x.title} onChange={(title) => setX({ ...x, title: title ?? '' })} max={60} />
                <Text label="Detail (optional)" value={x.text} onChange={(text) => setX({ ...x, text })} max={160} />
              </Grid>
            )}
          />
        </>
      );
    }
    case 'imageText': {
      const it = s as Of<'imageText'>;
      return (
        <>
          <Grid>
            <ImageField label="Image" value={it.imageUrl} onChange={(imageUrl) => up<Of<'imageText'>>({ imageUrl })} />
            <Choice
              label="Image side"
              value={it.imageSide ?? 'left'}
              onChange={(imageSide) => up<Of<'imageText'>>({ imageSide })}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'right', label: 'Right' },
              ]}
            />
            <Text
              label="Small line above"
              value={it.eyebrow}
              onChange={(eyebrow) => up<Of<'imageText'>>({ eyebrow })}
              max={60}
            />
            <Text
              label="Heading"
              value={it.heading}
              onChange={(heading) => up<Of<'imageText'>>({ heading })}
              max={120}
            />
          </Grid>
          <Area
            label="Text"
            hint={FORMAT_HINT}
            rows={5}
            value={it.body}
            onChange={(body) => up<Of<'imageText'>>({ body })}
          />
          <Grid>
            <Text
              label="Button text"
              value={it.buttonLabel}
              onChange={(buttonLabel) => up<Of<'imageText'>>({ buttonLabel })}
              max={40}
            />
            {link('Button link', it.buttonUrl, (buttonUrl) => up<Of<'imageText'>>({ buttonUrl }))}
          </Grid>
        </>
      );
    }
    case 'text': {
      const t = s as Of<'text'>;
      return (
        <>
          <Text label="Heading" value={t.heading} onChange={(heading) => up<Of<'text'>>({ heading })} max={120} />
          <Area
            label="Text"
            hint={FORMAT_HINT}
            rows={10}
            max={20000}
            value={t.body}
            onChange={(body) => up<Of<'text'>>({ body })}
          />
          <Grid>
            <Choice
              label="Align"
              value={t.align ?? 'left'}
              onChange={(align) => up<Of<'text'>>({ align })}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'center', label: 'Centre' },
              ]}
            />
            <Choice
              label="Width"
              value={t.width ?? 'narrow'}
              onChange={(width) => up<Of<'text'>>({ width })}
              options={[
                { value: 'narrow', label: 'Easy reading' },
                { value: 'wide', label: 'Wide' },
              ]}
            />
          </Grid>
        </>
      );
    }
    case 'gallery': {
      const g = s as Of<'gallery'>;
      return (
        <>
          <Grid>
            <Text label="Title" value={g.title} onChange={(title) => up<Of<'gallery'>>({ title })} max={80} />
            <NumberField
              label="Columns"
              min={2}
              max={6}
              value={g.columns}
              onChange={(columns) => up<Of<'gallery'>>({ columns: columns ?? 4 })}
            />
          </Grid>
          <ListEditor<Of<'gallery'>['images'][number]>
            items={g.images}
            onChange={(images) => up<Of<'gallery'>>({ images })}
            make={() => ({ url: '' })}
            addLabel="Add image"
            max={24}
            title={(x, i) => x.caption || `Image ${i + 1}`}
            render={(x, setX) => (
              <Grid>
                <ImageField
                  label="Image"
                  value={x.url || undefined}
                  onChange={(url) => setX({ ...x, url: url ?? '' })}
                />
                <div className="space-y-3">
                  <Text label="Caption" value={x.caption} onChange={(caption) => setX({ ...x, caption })} max={80} />
                  {link('Link (optional)', x.link, (l) => setX({ ...x, link: l }))}
                </div>
              </Grid>
            )}
          />
        </>
      );
    }
    case 'testimonials': {
      const t = s as Of<'testimonials'>;
      return (
        <>
          <Text label="Title" value={t.title} onChange={(title) => up<Of<'testimonials'>>({ title })} max={80} />
          <ListEditor<Of<'testimonials'>['items'][number]>
            items={t.items}
            onChange={(items) => up<Of<'testimonials'>>({ items })}
            make={() => ({ quote: '', name: '' })}
            addLabel="Add review"
            max={12}
            title={(x) => x.name || 'Review'}
            render={(x, setX) => (
              <div className="space-y-3">
                <Area
                  label="Review"
                  rows={2}
                  max={400}
                  value={x.quote}
                  onChange={(quote) => setX({ ...x, quote: quote ?? '' })}
                />
                <Grid>
                  <Text label="Name" value={x.name} onChange={(name) => setX({ ...x, name: name ?? '' })} max={60} />
                  <Text label="City (optional)" value={x.place} onChange={(place) => setX({ ...x, place })} max={60} />
                </Grid>
              </div>
            )}
          />
        </>
      );
    }
    case 'faq': {
      const f = s as Of<'faq'>;
      return (
        <>
          <Text label="Title" value={f.title} onChange={(title) => up<Of<'faq'>>({ title })} max={80} />
          <ListEditor<Of<'faq'>['items'][number]>
            items={f.items}
            onChange={(items) => up<Of<'faq'>>({ items })}
            make={() => ({ q: '', a: '' })}
            addLabel="Add question"
            max={30}
            title={(x) => x.q || 'Question'}
            render={(x, setX) => (
              <div className="space-y-3">
                <Text label="Question" value={x.q} onChange={(q) => setX({ ...x, q: q ?? '' })} max={200} />
                <Area label="Answer" rows={3} value={x.a} onChange={(a) => setX({ ...x, a: a ?? '' })} />
              </div>
            )}
          />
        </>
      );
    }
    case 'contact': {
      const c = s as Of<'contact'>;
      return (
        <>
          <p className="text-xs text-ink-500">Phone, email, WhatsApp and address come from the Contact & SEO tab.</p>
          <Grid>
            <Text label="Title" value={c.title} onChange={(title) => up<Of<'contact'>>({ title })} max={80} />
            <Text label="Text" value={c.text} onChange={(text) => up<Of<'contact'>>({ text })} max={400} />
          </Grid>
          <Switch label="Show a map" checked={c.showMap} onChange={(showMap) => up<Of<'contact'>>({ showMap })} />
          {c.showMap && (
            <Text
              label="Map search (optional)"
              hint="Defaults to the address"
              value={c.mapQuery}
              onChange={(mapQuery) => up<Of<'contact'>>({ mapQuery })}
            />
          )}
        </>
      );
    }
    case 'offers': {
      const c = s as Of<'offers'>;
      return (
        <>
          <p className="text-xs text-ink-500">Shows every offer marked "Show on the website" in the Offers tab.</p>
          <Grid>
            <Text label="Title" value={c.title} onChange={(title) => up<Of<'offers'>>({ title })} max={80} />
            <Text label="Text (optional)" value={c.text} onChange={(text) => up<Of<'offers'>>({ text })} max={300} />
          </Grid>
        </>
      );
    }
    case 'posts': {
      const c = s as Of<'posts'>;
      return (
        <Grid>
          <Text label="Title" value={c.title} onChange={(title) => up<Of<'posts'>>({ title })} max={80} />
          <Text
            label="Only posts tagged (optional)"
            hint="e.g. Gifting. Empty shows the latest posts."
            value={c.tag}
            onChange={(tag) => up<Of<'posts'>>({ tag })}
            max={40}
          />
          <NumberField
            label="How many"
            min={1}
            max={12}
            value={c.limit}
            onChange={(limit) => up<Of<'posts'>>({ limit: limit ?? 3 })}
          />
        </Grid>
      );
    }
  }
}

export const FORMAT_HINT = 'Blank line = new paragraph · ## Heading · - list item · **bold** · [link text](/shop)';
