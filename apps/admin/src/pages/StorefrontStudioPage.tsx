import {
  BODY_FONTS,
  HEADING_FONTS,
  type StoreDesign,
  type StoreMenuItem,
  type StorePage,
  type StoreSortKey,
  type Storefront,
} from '@jeweller/api';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ExternalLink, FilePlus2, Globe, Save, Trash2 } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import {
  Area,
  Choice,
  ColorField,
  Grid,
  ImageField,
  ListEditor,
  NumberField,
  Switch,
  Text,
} from '../components/studio/fields';
import { BlogTab } from '../components/studio/BlogTab';
import { CheckoutTab } from '../components/studio/CheckoutTab';
import { OffersTab } from '../components/studio/OffersTab';
import { SectionsEditor } from '../components/studio/SectionsEditor';
import { Badge, Card, cx, ErrorText, PageHeader, Skeleton, Spinner } from '../components/ui';
import { api } from '../lib/api';
import { useSession } from '../lib/session';

type Tab = 'look' | 'home' | 'pages' | 'blog' | 'offers' | 'checkout' | 'menus' | 'filters' | 'contact';
const TABS: { value: Tab; label: string }[] = [
  { value: 'look', label: 'Look' },
  { value: 'home', label: 'Home page' },
  { value: 'pages', label: 'Pages' },
  { value: 'blog', label: 'Blog' },
  { value: 'offers', label: 'Offers' },
  { value: 'checkout', label: 'Checkout & payments' },
  { value: 'menus', label: 'Menus' },
  { value: 'filters', label: 'Shop filters' },
  { value: 'contact', label: 'Contact & SEO' },
];
const DESIGN_TABS: Tab[] = ['look', 'menus', 'filters', 'contact'];

/** Address of a brand's website: its primary domain. */
export function siteUrl(sf: Storefront) {
  const d = sf.domains.find((x) => x.isPrimary) ?? sf.domains[0];
  if (!d) return null;
  const local = d.hostname.endsWith('.localhost') || d.hostname.startsWith('localhost');
  return `${local ? 'http' : 'https'}://${d.hostname}${local && !d.hostname.includes(':') ? ':3001' : ''}`;
}

const LINKS_ID = 'studio-links';

/** Everything a brand's website shows, edited in one place. */
export function StorefrontStudioPage() {
  const { id } = useParams();
  const { storefronts, me } = useSession();
  const sf = storefronts.find((s) => s.id === id);
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.find((t) => t.value === params.get('tab'))?.value ?? 'look';
  const setTab = (t: Tab) => setParams(t === 'look' ? {} : { tab: t }, { replace: true });

  const designQ = useQuery({
    queryKey: ['studio-design', id],
    queryFn: () => api.storefronts.design(id!),
    enabled: !!id,
  });
  const pagesQ = useQuery({ queryKey: ['studio-pages', id], queryFn: () => api.storefronts.pages(id!), enabled: !!id });
  const categoriesQ = useQuery({ queryKey: ['categories'], queryFn: api.categories.list });
  const [design, setDesign] = useState<StoreDesign | null>(null);
  useEffect(() => {
    if (designQ.data) setDesign(structuredClone(designQ.data));
  }, [designQ.data]);
  const dirty = !!design && !!designQ.data && JSON.stringify(design) !== JSON.stringify(designQ.data);

  const saveDesign = useMutation({
    mutationFn: () => api.storefronts.saveDesign(id!, design!),
    onSuccess: (d) => {
      qc.setQueryData(['studio-design', id], d);
      void qc.invalidateQueries({ queryKey: ['storefronts'] });
      toast.success('Website design saved. It is live now.');
    },
  });

  const categories = useMemo(
    () =>
      (categoriesQ.data ?? [])
        .filter((c) => c.isActive)
        .map((c) => ({ name: c.name, slug: c.slug, attributes: c.attributes })),
    [categoriesQ.data],
  );
  const ctx = { categories, linkList: LINKS_ID };
  const url = sf ? siteUrl(sf) : null;

  if (!sf) return <Skeleton className="h-96 w-full" />;
  const set = (patch: Partial<StoreDesign>) => setDesign((d) => (d ? { ...d, ...patch } : d));

  return (
    <div>
      <Link to="/storefronts" className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-ink-900">
        <ArrowLeft className="size-4" /> Storefronts
      </Link>
      <PageHeader
        title={`${sf.name} website`}
        subtitle="Theme, pages, banners, menus and filters. Saved changes go live straight away."
        actions={
          <>
            {url && (
              <a className="btn-secondary" href={url} target="_blank" rel="noreferrer">
                <Globe className="size-4" /> Open website <ExternalLink className="size-3.5" />
              </a>
            )}
            {DESIGN_TABS.includes(tab) && me.isSuperAdmin && (
              <button
                type="button"
                className="btn-gold"
                disabled={!dirty || saveDesign.isPending}
                onClick={() => saveDesign.mutate()}
              >
                {saveDesign.isPending ? <Spinner /> : <Save className="size-4" />} {dirty ? 'Save design' : 'Saved'}
              </button>
            )}
          </>
        }
      />
      <datalist id={LINKS_ID}>
        <option value="/">Home</option>
        <option value="/shop">Shop all</option>
        <option value="/blog">Blog</option>
        <option value="/offers">Offers</option>
        {categories.map((c) => (
          <option key={c.slug} value={`/shop/${c.slug}`}>
            {c.name}
          </option>
        ))}
        {pagesQ.data
          ?.filter((p) => p.slug !== 'home')
          .map((p) => (
            <option key={p.id} value={`/pages/${p.slug}`}>
              {p.title}
            </option>
          ))}
      </datalist>

      <div className="no-scrollbar -mx-4 mb-6 flex gap-1 overflow-x-auto border-b border-ink-200 px-4 sm:mx-0 sm:px-0">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            onClick={() => setTab(t.value)}
            className={cx(
              '-mb-px border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition',
              tab === t.value ? 'border-gold-500 text-ink-900' : 'border-transparent text-ink-500 hover:text-ink-900',
            )}
          >
            {t.label}
            {DESIGN_TABS.includes(t.value) && dirty && t.value === tab ? ' •' : ''}
          </button>
        ))}
      </div>
      <ErrorText error={designQ.error ?? pagesQ.error ?? saveDesign.error} />

      {DESIGN_TABS.includes(tab) && !design && <Skeleton className="h-96 w-full" />}
      {design && tab === 'look' && <LookTab d={design} set={set} />}
      {design && tab === 'menus' && <MenusTab d={design} set={set} />}
      {design && tab === 'filters' && <FiltersTab d={design} set={set} categories={categories} />}
      {design && tab === 'contact' && <ContactTab d={design} set={set} />}
      {tab === 'blog' && <BlogTab storefrontId={sf.id} siteUrl={url} />}
      {tab === 'offers' && <OffersTab storefrontId={sf.id} categories={categories} />}
      {tab === 'checkout' && <CheckoutTab storefront={sf} canEdit={me.isSuperAdmin} />}
      {(tab === 'home' || tab === 'pages') &&
        (pagesQ.data ? (
          <PagesTab storefrontId={sf.id} pages={pagesQ.data} homeOnly={tab === 'home'} ctx={ctx} siteUrl={url} />
        ) : (
          <Skeleton className="h-96 w-full" />
        ))}
    </div>
  );
}

type SetDesign = (patch: Partial<StoreDesign>) => void;

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Card title={title}>
      {note && <p className="-mt-2 mb-4 text-sm text-ink-500">{note}</p>}
      <div className="space-y-4">{children}</div>
    </Card>
  );
}

function LookTab({ d, set }: { d: StoreDesign; set: SetDesign }) {
  const c = d.colors;
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <Section title="Brand">
          <Grid>
            <ImageField
              label="Logo"
              value={d.logoUrl}
              onChange={(logoUrl) => set({ logoUrl })}
              hint="PNG or SVG with a clear background"
            />
            <ImageField
              label="Browser icon (favicon)"
              value={d.faviconUrl}
              onChange={(faviconUrl) => set({ faviconUrl })}
              hint="Square, at least 64 × 64"
            />
          </Grid>
          <Text label="Tagline" value={d.tagline} onChange={(tagline) => set({ tagline })} max={160} />
        </Section>
        <Section title="Colours">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ColorField
              label="Brand colour"
              value={c.primary}
              onChange={(primary) => set({ colors: { ...c, primary } })}
            />
            <ColorField
              label="Footer & accents"
              value={c.accent}
              onChange={(accent) => set({ colors: { ...c, accent } })}
            />
            <ColorField
              label="Page background"
              value={c.background}
              onChange={(background) => set({ colors: { ...c, background } })}
            />
            <ColorField label="Text" value={c.text} onChange={(text) => set({ colors: { ...c, text } })} />
          </div>
        </Section>
        <Section title="Fonts and shapes">
          <Grid>
            <label className="block">
              <span className="label">Heading font</span>
              <select
                className="input"
                value={d.fonts.heading}
                onChange={(e) =>
                  set({ fonts: { ...d.fonts, heading: e.target.value as StoreDesign['fonts']['heading'] } })
                }
              >
                {HEADING_FONTS.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">Body font</span>
              <select
                className="input"
                value={d.fonts.body}
                onChange={(e) => set({ fonts: { ...d.fonts, body: e.target.value as StoreDesign['fonts']['body'] } })}
              >
                {BODY_FONTS.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            <Choice
              label="Corners"
              value={d.corners}
              onChange={(corners) => set({ corners })}
              options={[
                { value: 'sharp', label: 'Sharp' },
                { value: 'soft', label: 'Soft' },
                { value: 'round', label: 'Round' },
              ]}
            />
            <Choice
              label="Buttons"
              value={d.buttons}
              onChange={(buttons) => set({ buttons })}
              options={[
                { value: 'pill', label: 'Pill' },
                { value: 'solid', label: 'Solid' },
                { value: 'outline', label: 'Outline' },
              ]}
            />
          </Grid>
        </Section>
        <Section title="Product cards">
          <Choice
            label="Photo shape"
            value={d.productCard.imageRatio}
            onChange={(imageRatio) => set({ productCard: { ...d.productCard, imageRatio } })}
            options={[
              { value: '1/1', label: 'Square' },
              { value: '4/5', label: 'Portrait' },
              { value: '3/4', label: 'Tall' },
            ]}
          />
          <Switch
            label="Show the second photo on hover"
            checked={d.productCard.showSecondImageOnHover}
            onChange={(v) => set({ productCard: { ...d.productCard, showSecondImageOnHover: v } })}
          />
          <Switch
            label="Show the category above the name"
            checked={d.productCard.showCategory}
            onChange={(v) => set({ productCard: { ...d.productCard, showCategory: v } })}
          />
        </Section>
        <Section title="Announcement bar" note="The thin strip above the header. Several messages take turns.">
          <Switch
            label="Show the announcement bar"
            checked={d.announcement.enabled}
            onChange={(enabled) => set({ announcement: { ...d.announcement, enabled } })}
          />
          {d.announcement.enabled && (
            <>
              <ListEditor<string>
                items={d.announcement.messages}
                onChange={(messages) => set({ announcement: { ...d.announcement, messages } })}
                make={() => ''}
                addLabel="Add message"
                max={5}
                title={(m, i) => m || `Message ${i + 1}`}
                render={(m, setM) => <Text label="Message" value={m} onChange={(v) => setM(v ?? '')} max={140} />}
              />
              <Grid>
                <Text
                  label="Link (optional)"
                  value={d.announcement.link}
                  onChange={(link) => set({ announcement: { ...d.announcement, link } })}
                  list={LINKS_ID}
                />
                <ColorField
                  label="Bar colour"
                  value={d.announcement.background ?? c.primary}
                  onChange={(background) => set({ announcement: { ...d.announcement, background } })}
                />
              </Grid>
            </>
          )}
        </Section>
      </div>
      <ThemePreview d={d} />
    </div>
  );
}

/** A small picture of how the colours and fonts sit together. */
function ThemePreview({ d }: { d: StoreDesign }) {
  const radius = d.corners === 'sharp' ? 0 : d.corners === 'round' ? 22 : 12;
  const btnRadius = d.buttons === 'pill' ? 999 : d.corners === 'sharp' ? 0 : 8;
  const heading = `"${d.fonts.heading}", "Fraunces Variable", Georgia, serif`;
  return (
    <div className="xl:sticky xl:top-4 xl:self-start">
      <link
        rel="stylesheet"
        href={`https://fonts.googleapis.com/css2?family=${d.fonts.heading.replaceAll(' ', '+')}:wght@400;600&family=${d.fonts.body.replaceAll(' ', '+')}:wght@400;600&display=swap`}
      />
      <p className="label mb-2">Preview</p>
      <div
        className="overflow-hidden rounded-2xl border border-ink-200 shadow-card"
        style={{ background: d.colors.background, color: d.colors.text, fontFamily: `"${d.fonts.body}", sans-serif` }}
      >
        {d.announcement.enabled && d.announcement.messages[0] && (
          <div
            className="px-3 py-1.5 text-center text-[9px] font-medium tracking-[0.15em] text-white uppercase"
            style={{ background: d.announcement.background ?? d.colors.primary }}
          >
            {d.announcement.messages[0]}
          </div>
        )}
        <div className="flex items-center justify-between border-b border-black/5 px-4 py-3">
          {d.logoUrl ? (
            <img src={d.logoUrl} alt="" className="h-6" />
          ) : (
            <span style={{ fontFamily: heading }} className="text-lg">
              Brand
            </span>
          )}
          <span className="text-[10px] tracking-wide uppercase opacity-60">Shop · About</span>
        </div>
        <div className="p-4">
          <div
            className="p-5 text-white"
            style={{ background: `color-mix(in oklab, ${d.colors.primary} 70%, black)`, borderRadius: radius }}
          >
            <p style={{ fontFamily: heading }} className="text-2xl leading-tight">
              {d.tagline || 'Jewellery, made to be noticed'}
            </p>
            <span
              className="mt-3 inline-block bg-white px-4 py-1.5 text-xs font-semibold text-stone-900"
              style={{ borderRadius: btnRadius }}
            >
              Shop now
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {[0, 1].map((i) => (
              <div key={i}>
                <div
                  className="bg-gradient-to-br from-stone-100 to-stone-200"
                  style={{ aspectRatio: d.productCard.imageRatio, borderRadius: radius }}
                />
                {d.productCard.showCategory && (
                  <p className="mt-1.5 text-[9px] tracking-widest uppercase opacity-50">Earrings</p>
                )}
                <p style={{ fontFamily: heading }} className="text-sm">
                  Kundan jhumka
                </p>
                <p className="text-xs font-semibold">₹1,290</p>
              </div>
            ))}
          </div>
          <span
            className="mt-4 inline-block px-4 py-1.5 text-xs font-semibold"
            style={{
              borderRadius: btnRadius,
              background: d.buttons === 'outline' ? 'transparent' : d.colors.primary,
              color: d.buttons === 'outline' ? d.colors.primary : 'white',
              border: `1.5px solid ${d.colors.primary}`,
            }}
          >
            Add to bag
          </span>
        </div>
        <div className="px-4 py-3 text-[10px] text-white/70" style={{ background: d.colors.accent }}>
          Footer
        </div>
      </div>
    </div>
  );
}

function MenusTab({ d, set }: { d: StoreDesign; set: SetDesign }) {
  const linkFields = (l: { label: string; url: string; newTab?: boolean }, setL: (x: typeof l) => void) => (
    <Grid>
      <Text label="Label" value={l.label} onChange={(label) => setL({ ...l, label: label ?? '' })} max={60} />
      <Text
        label="Link"
        value={l.url}
        onChange={(url) => setL({ ...l, url: url ?? '' })}
        list={LINKS_ID}
        placeholder="/shop/rings"
      />
    </Grid>
  );
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title="Header" note="Links across the top. Add sub-links to make a drop-down.">
        <Grid>
          <Choice
            label="Logo position"
            value={d.header.logoAlign}
            onChange={(logoAlign) => set({ header: { ...d.header, logoAlign } })}
            options={[
              { value: 'left', label: 'Left' },
              { value: 'center', label: 'Centre' },
            ]}
          />
          <div className="space-y-3 pt-1">
            <Switch
              label="Stay on top while scrolling"
              checked={d.header.sticky}
              onChange={(sticky) => set({ header: { ...d.header, sticky } })}
            />
            <Switch
              label="Show search"
              checked={d.header.showSearch}
              onChange={(showSearch) => set({ header: { ...d.header, showSearch } })}
            />
          </div>
        </Grid>
        <ListEditor<StoreMenuItem>
          items={d.header.menu}
          onChange={(menu) => set({ header: { ...d.header, menu } })}
          make={() => ({ label: 'New link', url: '/shop', children: [] })}
          addLabel="Add menu link"
          max={12}
          title={(m) => m.label}
          render={(m, setM) => (
            <div className="space-y-3">
              {linkFields(m, (x) => setM({ ...m, ...x }))}
              <details className="rounded-lg bg-white p-2">
                <summary className="cursor-pointer text-xs font-medium text-ink-600">
                  Drop-down links ({m.children?.length ?? 0})
                </summary>
                <div className="mt-3">
                  <ListEditor
                    items={m.children ?? []}
                    onChange={(children) => setM({ ...m, children })}
                    make={() => ({ label: 'Sub-link', url: '/shop' })}
                    addLabel="Add sub-link"
                    max={20}
                    title={(x) => x.label}
                    render={(x, setX) => linkFields(x, setX)}
                  />
                </div>
              </details>
            </div>
          )}
        />
      </Section>
      <Section title="Footer">
        <Area
          label="About text"
          rows={3}
          max={400}
          value={d.footer.about}
          onChange={(about) => set({ footer: { ...d.footer, about } })}
        />
        <ListEditor
          items={d.footer.columns}
          onChange={(columns) => set({ footer: { ...d.footer, columns } })}
          make={() => ({ title: 'Column', links: [] })}
          addLabel="Add column"
          max={4}
          title={(c) => c.title}
          render={(col, setCol) => (
            <div className="space-y-3">
              <Text
                label="Column title"
                value={col.title}
                onChange={(title) => setCol({ ...col, title: title ?? '' })}
                max={40}
              />
              <ListEditor
                items={col.links}
                onChange={(links) => setCol({ ...col, links })}
                make={() => ({ label: 'Link', url: '/pages/about' })}
                addLabel="Add link"
                max={12}
                title={(x) => x.label}
                render={(x, setX) => linkFields(x, setX)}
              />
            </div>
          )}
        />
        <Text
          label="Copyright line"
          value={d.footer.copyright}
          onChange={(copyright) => set({ footer: { ...d.footer, copyright } })}
          placeholder={`© ${new Date().getFullYear()} Your brand. All rights reserved.`}
        />
        <Switch
          label="Show payment badges (UPI, Visa…)"
          checked={d.footer.showPaymentIcons}
          onChange={(showPaymentIcons) => set({ footer: { ...d.footer, showPaymentIcons } })}
        />
      </Section>
    </div>
  );
}

const SORTS: { value: StoreSortKey; label: string }[] = [
  { value: 'newest', label: 'New arrivals' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name_asc', label: 'Name: A to Z' },
];

function FiltersTab({
  d,
  set,
  categories,
}: {
  d: StoreDesign;
  set: SetDesign;
  categories: { name: string; attributes: { name: string; values: string[] }[] }[];
}) {
  const f = d.filters;
  const setF = (patch: Partial<StoreDesign['filters']>) => set({ filters: { ...f, ...patch } });
  const attributeNames = [
    ...new Set(categories.flatMap((c) => c.attributes.filter((a) => a.values.length).map((a) => a.name))),
  ];
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title="Filters on the shop page">
        <Switch label="Category list" checked={f.showCategory} onChange={(showCategory) => setF({ showCategory })} />
        <Switch label="Price ranges" checked={f.showPrice} onChange={(showPrice) => setF({ showPrice })} />
        <Switch label="“In stock only”" checked={f.showInStock} onChange={(showInStock) => setF({ showInStock })} />
        <div>
          <p className="label mb-1.5">Filter by product details</p>
          {attributeNames.length === 0 ? (
            <p className="text-xs text-ink-400">
              Add details with fixed values (like Colour or Size) to categories to filter by them.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {attributeNames.map((name) => (
                <button
                  key={name}
                  type="button"
                  aria-pressed={f.attributes.includes(name)}
                  onClick={() => setF({ attributes: toggle(f.attributes, name) })}
                  className={cx(
                    'rounded-full border px-3 py-1 text-xs font-medium transition',
                    f.attributes.includes(name)
                      ? 'border-gold-500 bg-gold-50 text-gold-800'
                      : 'border-ink-200 text-ink-500 hover:border-ink-300',
                  )}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>
        {f.showPrice && (
          <ListEditor
            items={f.priceRanges}
            onChange={(priceRanges) => setF({ priceRanges })}
            make={() => ({ label: 'Under ₹999', max: 999 })}
            addLabel="Add price range"
            max={8}
            title={(r) => r.label}
            render={(r, setR) => (
              <div className="grid gap-3 sm:grid-cols-3">
                <Text label="Label" value={r.label} onChange={(label) => setR({ ...r, label: label ?? '' })} max={40} />
                <NumberField label="From ₹" min={0} value={r.min} onChange={(min) => setR({ ...r, min })} />
                <NumberField label="Up to ₹" min={0} value={r.max} onChange={(max) => setR({ ...r, max })} />
              </div>
            )}
          />
        )}
      </Section>
      <Section title="Sorting and paging">
        <div>
          <p className="label mb-1.5">Sort options shown</p>
          <div className="flex flex-wrap gap-2">
            {SORTS.map((s) => (
              <button
                key={s.value}
                type="button"
                aria-pressed={f.sorts.includes(s.value)}
                onClick={() => {
                  const sorts = toggle(f.sorts, s.value);
                  if (sorts.length)
                    setF({ sorts, defaultSort: sorts.includes(f.defaultSort) ? f.defaultSort : sorts[0]! });
                }}
                className={cx(
                  'rounded-full border px-3 py-1 text-xs font-medium transition',
                  f.sorts.includes(s.value)
                    ? 'border-gold-500 bg-gold-50 text-gold-800'
                    : 'border-ink-200 text-ink-500 hover:border-ink-300',
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="label">Default sort</span>
          <select
            className="input"
            value={f.defaultSort}
            onChange={(e) => setF({ defaultSort: e.target.value as StoreSortKey })}
          >
            {SORTS.filter((s) => f.sorts.includes(s.value)).map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <NumberField
          label="Designs per page"
          min={8}
          max={60}
          value={f.pageSize}
          onChange={(pageSize) => setF({ pageSize: pageSize ?? 24 })}
        />
      </Section>
    </div>
  );
}

function ContactTab({ d, set }: { d: StoreDesign; set: SetDesign }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title="Contact" note="Shown in the footer and on the Contact page.">
        <Grid>
          <Text
            label="Phone"
            value={d.contact.phone}
            onChange={(phone) => set({ contact: { ...d.contact, phone } })}
            max={30}
          />
          <Text
            label="Email"
            value={d.contact.email}
            onChange={(email) => set({ contact: { ...d.contact, email } })}
            max={120}
          />
        </Grid>
        <Area
          label="Address"
          rows={2}
          max={300}
          value={d.contact.address}
          onChange={(address) => set({ contact: { ...d.contact, address } })}
        />
        <Text
          label="Opening hours"
          value={d.contact.hours}
          onChange={(hours) => set({ contact: { ...d.contact, hours } })}
          placeholder="Mon–Sat, 10 am – 7 pm"
          max={120}
        />
      </Section>
      <Section title="Social and WhatsApp">
        <Text
          label="WhatsApp number"
          hint="With country code, e.g. 919825012345. Shows a chat button on every page."
          value={d.social.whatsapp}
          onChange={(whatsapp) => set({ social: { ...d.social, whatsapp } })}
          max={20}
        />
        <Grid>
          <Text
            label="Instagram"
            value={d.social.instagram}
            onChange={(instagram) => set({ social: { ...d.social, instagram } })}
            placeholder="https://instagram.com/…"
          />
          <Text
            label="Facebook"
            value={d.social.facebook}
            onChange={(facebook) => set({ social: { ...d.social, facebook } })}
          />
          <Text
            label="YouTube"
            value={d.social.youtube}
            onChange={(youtube) => set({ social: { ...d.social, youtube } })}
          />
          <Text
            label="Pinterest"
            value={d.social.pinterest}
            onChange={(pinterest) => set({ social: { ...d.social, pinterest } })}
          />
        </Grid>
      </Section>
      <Section title="Search engines (SEO)" note="What Google and link previews show for the website.">
        <Text
          label="Title"
          hint={`${d.seo.title?.length ?? 0}/70`}
          value={d.seo.title}
          onChange={(title) => set({ seo: { ...d.seo, title } })}
          max={70}
        />
        <Area
          label="Description"
          hint={`${d.seo.description?.length ?? 0}/170`}
          rows={3}
          max={170}
          value={d.seo.description}
          onChange={(description) => set({ seo: { ...d.seo, description } })}
        />
        <ImageField
          label="Share image"
          hint="1200 × 630, shown when the link is shared"
          value={d.seo.imageUrl}
          onChange={(imageUrl) => set({ seo: { ...d.seo, imageUrl } })}
        />
      </Section>
      <Section title="Tracking">
        <Text
          label="Google Analytics / Ads tag ID"
          placeholder="G-XXXXXXX"
          value={d.tracking.googleTagId}
          onChange={(googleTagId) => set({ tracking: { ...d.tracking, googleTagId } })}
          max={40}
        />
        <Text
          label="Meta (Facebook) pixel ID"
          value={d.tracking.metaPixelId}
          onChange={(metaPixelId) => set({ tracking: { ...d.tracking, metaPixelId } })}
          max={40}
        />
      </Section>
    </div>
  );
}

function PagesTab({
  storefrontId,
  pages,
  homeOnly,
  ctx,
  siteUrl: url,
}: {
  storefrontId: string;
  pages: StorePage[];
  homeOnly: boolean;
  ctx: { categories: { name: string; slug: string }[]; linkList: string };
  siteUrl: string | null;
}) {
  const qc = useQueryClient();
  const home = pages.find((p) => p.slug === 'home');
  const others = pages.filter((p) => p.slug !== 'home');
  const [selected, setSelected] = useState<string | null>(null);
  const current = homeOnly ? home : (others.find((p) => p.id === selected) ?? others[0]);
  const [draft, setDraft] = useState<StorePage | null>(null);
  useEffect(() => {
    setDraft(current ? structuredClone(current) : null);
  }, [current]);
  const dirty = !!draft && !!current && JSON.stringify(draft) !== JSON.stringify(current);
  const refresh = () => qc.invalidateQueries({ queryKey: ['studio-pages', storefrontId] });

  const save = useMutation({
    mutationFn: () =>
      api.storefronts.updatePage(storefrontId, draft!.id, {
        title: draft!.title,
        slug: draft!.slug,
        sections: draft!.sections,
        seo: draft!.seo,
        isPublished: draft!.isPublished,
      }),
    onSuccess: () => {
      void refresh();
      toast.success(`${draft!.title} saved. It is live now.`);
    },
  });
  const create = useMutation({
    mutationFn: () => {
      let n = 1;
      while (pages.some((p) => p.slug === `new-page${n > 1 ? `-${n}` : ''}`)) n++;
      return api.storefronts.createPage(storefrontId, {
        title: 'New page',
        slug: `new-page${n > 1 ? `-${n}` : ''}`,
        sections: [
          { id: Math.random().toString(36).slice(2, 10), type: 'text', heading: 'New page', body: 'Write here.' },
        ],
        seo: {},
        isPublished: false,
      });
    },
    onSuccess: (p) => {
      void refresh().then(() => setSelected(p.id));
      toast.success('Page added as a draft');
    },
  });
  const remove = useMutation({
    mutationFn: (p: StorePage) => api.storefronts.removePage(storefrontId, p.id),
    onSuccess: () => {
      setSelected(null);
      void refresh();
      toast.success('Page deleted');
    },
  });

  const editor = draft && (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="truncate font-display text-xl text-ink-900">{draft.title}</h2>
          {!draft.isPublished && <Badge tone="warn">Draft</Badge>}
        </div>
        <div className="flex gap-2">
          {url && draft.isPublished && (
            <a
              className="btn-secondary"
              href={`${url}${draft.slug === 'home' ? '/' : `/pages/${draft.slug}`}`}
              target="_blank"
              rel="noreferrer"
            >
              View <ExternalLink className="size-3.5" />
            </a>
          )}
          <button type="button" className="btn-gold" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
            {save.isPending ? <Spinner /> : <Save className="size-4" />} {dirty ? 'Save page' : 'Saved'}
          </button>
        </div>
      </div>
      <ErrorText error={save.error} />
      {draft.slug !== 'home' && (
        <Card>
          <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Text
              label="Page title"
              value={draft.title}
              onChange={(title) => setDraft({ ...draft, title: title ?? '' })}
              max={120}
            />
            <Text
              label="Address"
              hint={`/pages/${draft.slug}`}
              value={draft.slug}
              onChange={(v) => setDraft({ ...draft, slug: (v ?? '').toLowerCase().replace(/[^a-z0-9-]+/g, '-') })}
              max={80}
            />
            <div className="pb-2">
              <Switch
                label="Published"
                checked={draft.isPublished}
                onChange={(isPublished) => setDraft({ ...draft, isPublished })}
              />
            </div>
          </div>
        </Card>
      )}
      <SectionsEditor sections={draft.sections} onChange={(sections) => setDraft({ ...draft, sections })} ctx={ctx} />
      <Card title="Search engines (SEO)">
        <div className="space-y-4">
          <Text
            label="Title"
            hint="Leave empty to use the page title"
            value={draft.seo.title}
            onChange={(title) => setDraft({ ...draft, seo: { ...draft.seo, title } })}
            max={70}
          />
          <Area
            label="Description"
            rows={2}
            max={170}
            value={draft.seo.description}
            onChange={(description) => setDraft({ ...draft, seo: { ...draft.seo, description } })}
          />
        </div>
      </Card>
      {draft.slug !== 'home' && (
        <button
          type="button"
          className="btn-ghost text-rose-700"
          onClick={() => remove.mutate(current!)}
          disabled={remove.isPending}
        >
          <Trash2 className="size-4" /> Delete this page
        </button>
      )}
    </div>
  );

  if (homeOnly) return editor;
  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      <div className="space-y-2 self-start lg:sticky lg:top-4">
        {others.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelected(p.id)}
            className={cx(
              'flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition',
              current?.id === p.id
                ? 'border-gold-400 bg-gold-50 text-ink-900'
                : 'border-ink-200 bg-white text-ink-600 hover:border-ink-300',
            )}
          >
            <span className="min-w-0">
              <span className="block truncate font-medium">{p.title}</span>
              <span className="block truncate text-xs text-ink-400">/pages/{p.slug}</span>
            </span>
            {!p.isPublished && <Badge tone="warn">Draft</Badge>}
          </button>
        ))}
        <button
          type="button"
          className="btn-secondary w-full"
          onClick={() => create.mutate()}
          disabled={create.isPending}
        >
          <FilePlus2 className="size-4" /> New page
        </button>
      </div>
      {editor}
    </div>
  );
}
