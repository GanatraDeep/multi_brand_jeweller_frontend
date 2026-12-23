import type { StoreConfig, StoreSection } from '@jeweller/api';
import Link from 'next/link';
import { OfferCards } from '@/components/Offers';
import { PostCard } from '@/components/PostCard';
import { ProductCard } from '@/components/ProductCard';
import { SmartLink } from '@/components/SmartLink';
import { Markdown } from '@/lib/markdown';
import { getStoreApi, isB2B } from '@/lib/store';
import { Hero } from './Hero';

type Of<T extends StoreSection['type']> = Extract<StoreSection, { type: T }>;

function Title({ children, center }: { children?: string; center?: boolean }) {
  if (!children) return null;
  return <h2 className={`font-display text-3xl font-light sm:text-4xl ${center ? 'text-center' : ''}`}>{children}</h2>;
}

const wrap = 'mx-auto max-w-7xl px-4 pt-14 sm:px-6 sm:pt-20';

async function Products({ s, config }: { s: Of<'products'>; config: StoreConfig }) {
  const api = await getStoreApi();
  const limit = s.limit ?? 8;
  const source = s.source ?? 'newest';
  const result = await api.store.products({
    pageSize: limit,
    category: source === 'category' ? s.category : undefined,
    skus: source === 'skus' ? (s.skus ?? []).join(',') : undefined,
    sort: source === 'price_low' ? 'price_asc' : source === 'price_high' ? 'price_desc' : 'newest',
  });
  let items = result.items;
  // Hand-picked products keep the order the owner chose.
  if (source === 'skus' && s.skus?.length) {
    const order = new Map(s.skus.map((sku, i) => [sku, i]));
    items = [...items].sort((a, b) => (order.get(a.sku) ?? 99) - (order.get(b.sku) ?? 99));
  }
  if (!items.length) return null;
  const carousel = s.layout === 'carousel';
  return (
    <section className={wrap}>
      <div className="flex items-end justify-between gap-4">
        <Title>{s.title}</Title>
        {s.viewAllUrl && (
          <SmartLink href={s.viewAllUrl} className="text-sm font-medium text-brand hover:underline">
            View all →
          </SmartLink>
        )}
      </div>
      <div
        className={
          carousel
            ? 'no-scrollbar -mx-4 mt-8 flex snap-x gap-4 overflow-x-auto px-4 sm:gap-6 [&>*]:w-[46%] [&>*]:shrink-0 [&>*]:snap-start sm:[&>*]:w-[30%] lg:[&>*]:w-[23%]'
            : 'mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4'
        }
      >
        {items.map((p) => (
          <ProductCard key={p.sku} product={p} showMoq={isB2B(config)} design={config.theme} />
        ))}
      </div>
    </section>
  );
}

async function Categories({ s }: { s: Of<'categories'> }) {
  const all = await (await getStoreApi()).store.categories();
  const list = s.slugs?.length ? s.slugs.map((slug) => all.find((c) => c.slug === slug)).filter((c) => !!c) : all;
  if (!list.length) return null;
  if (s.style === 'circles') {
    return (
      <section className={wrap}>
        <Title center>{s.title}</Title>
        <div className="no-scrollbar mt-8 flex justify-start gap-6 overflow-x-auto sm:justify-center">
          {list.map((c) => (
            <Link
              key={c.id}
              href={`/shop/${c.slug}`}
              className="group flex w-24 shrink-0 flex-col items-center gap-3 sm:w-28"
            >
              <span className="size-24 overflow-hidden rounded-full bg-brand-soft ring-1 ring-stone-200 sm:size-28">
                {c.imageUrl && (
                  <img
                    src={c.imageUrl}
                    alt=""
                    className="size-full object-cover transition duration-500 group-hover:scale-105"
                  />
                )}
              </span>
              <span className="text-center text-sm font-medium">{c.name}</span>
            </Link>
          ))}
        </div>
      </section>
    );
  }
  return (
    <section className={wrap}>
      <Title>{s.title}</Title>
      <div className="no-scrollbar -mx-4 mt-6 flex snap-x gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {list.map((c) => (
          <Link
            key={c.id}
            href={`/shop/${c.slug}`}
            className="group relative aspect-[4/5] w-44 shrink-0 snap-start overflow-hidden rounded-store bg-gradient-to-br from-brand-soft to-stone-200 sm:w-auto"
          >
            {c.imageUrl && (
              <img
                src={c.imageUrl}
                alt=""
                className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-105"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/0 to-black/0" />
            <div className="absolute inset-x-0 bottom-0 p-4">
              <p className="font-display text-xl text-white sm:text-2xl">{c.name}</p>
              <p className="mt-0.5 text-xs tracking-wide text-white/80">Explore →</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function Banner({ s }: { s: Of<'banner'> }) {
  const inner = (
    <div
      className="relative flex min-h-56 items-center overflow-hidden rounded-store bg-brand-deep text-white sm:min-h-72"
      style={s.background ? { background: s.background } : undefined}
    >
      {s.imageUrl && (
        <picture>
          {s.mobileImageUrl && <source media="(max-width: 640px)" srcSet={s.mobileImageUrl} />}
          <img src={s.imageUrl} alt={s.heading ?? ''} className="absolute inset-0 size-full object-cover" />
        </picture>
      )}
      {(s.heading || s.text) && s.imageUrl && <div className="absolute inset-0 bg-black/25" />}
      <div className="relative px-8 py-10 sm:px-14">
        {s.heading && <p className="max-w-xl font-display text-3xl leading-tight sm:text-5xl">{s.heading}</p>}
        {s.text && <p className="mt-3 max-w-lg text-white/85">{s.text}</p>}
        {s.buttonLabel && <span className="btn-store-light mt-6">{s.buttonLabel}</span>}
      </div>
    </div>
  );
  const href = s.link || s.buttonUrl;
  return <section className={wrap}>{href ? <SmartLink href={href}>{inner}</SmartLink> : inner}</section>;
}

function Features({ s }: { s: Of<'features'> }) {
  return (
    <section className={s.title ? wrap : 'border-b border-stone-200/70 bg-white'}>
      {s.title && <Title center>{s.title}</Title>}
      <ul
        className={
          s.title
            ? 'mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4'
            : 'no-scrollbar mx-auto flex max-w-7xl gap-8 overflow-x-auto px-4 py-5 text-sm whitespace-nowrap sm:justify-between sm:px-6'
        }
      >
        {s.items.map((f) =>
          s.title ? (
            <li key={f.title} className="rounded-store border border-stone-200 bg-white p-6 text-center">
              <p className="font-display text-lg">{f.title}</p>
              {f.text && <p className="mt-2 text-sm opacity-70">{f.text}</p>}
            </li>
          ) : (
            <li key={f.title} className="flex items-center gap-2.5 opacity-80">
              <span className="size-1.5 rounded-full bg-brand" />
              {f.title}
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

function ImageText({ s }: { s: Of<'imageText'> }) {
  return (
    <section className={wrap}>
      <div
        className={`grid items-center gap-8 md:grid-cols-2 md:gap-14 ${s.imageSide === 'right' ? 'md:[&>*:first-child]:order-2' : ''}`}
      >
        <div className="aspect-[4/3] overflow-hidden rounded-store bg-brand-soft">
          {s.imageUrl && <img src={s.imageUrl} alt="" className="size-full object-cover" />}
        </div>
        <div>
          {s.eyebrow && <p className="text-xs font-semibold tracking-[0.25em] text-brand uppercase">{s.eyebrow}</p>}
          {s.heading && <h2 className="mt-3 font-display text-3xl font-light sm:text-4xl">{s.heading}</h2>}
          {s.body && (
            <div className="prose-store mt-5 opacity-80">
              <Markdown text={s.body} />
            </div>
          )}
          {s.buttonLabel && (
            <SmartLink href={s.buttonUrl || '/shop'} className="btn-store mt-4">
              {s.buttonLabel}
            </SmartLink>
          )}
        </div>
      </div>
    </section>
  );
}

function Text({ s }: { s: Of<'text'> }) {
  return (
    <section
      className={`mx-auto px-4 pt-14 sm:px-6 sm:pt-20 ${s.width === 'wide' ? 'max-w-5xl' : 'max-w-3xl'} ${s.align === 'center' ? 'text-center' : ''}`}
    >
      {s.heading && <h1 className="font-display text-4xl font-light sm:text-5xl">{s.heading}</h1>}
      {s.body && (
        <div className="prose-store mt-6 opacity-85">
          <Markdown text={s.body} />
        </div>
      )}
    </section>
  );
}

function Gallery({ s }: { s: Of<'gallery'> }) {
  return (
    <section className={wrap}>
      <Title>{s.title}</Title>
      <div
        className="mt-8 grid grid-cols-2 gap-3 sm:gap-4"
        style={{ gridTemplateColumns: `repeat(${Math.min(s.columns ?? 4, 6)}, minmax(0, 1fr))` }}
      >
        {s.images.map((img, i) => {
          const pic = (
            <figure className="group overflow-hidden rounded-store">
              <img
                src={img.url}
                alt={img.caption ?? ''}
                className="aspect-square w-full object-cover transition duration-500 group-hover:scale-105"
              />
              {img.caption && <figcaption className="mt-2 text-sm opacity-75">{img.caption}</figcaption>}
            </figure>
          );
          return img.link ? (
            <SmartLink key={i} href={img.link}>
              {pic}
            </SmartLink>
          ) : (
            <div key={i}>{pic}</div>
          );
        })}
      </div>
    </section>
  );
}

function Testimonials({ s }: { s: Of<'testimonials'> }) {
  return (
    <section className={wrap}>
      <Title center>{s.title}</Title>
      <div className="no-scrollbar mt-8 flex snap-x gap-5 overflow-x-auto pb-2">
        {s.items.map((t) => (
          <figure
            key={t.name + t.quote.slice(0, 20)}
            className="w-80 shrink-0 snap-start rounded-store border border-stone-200 bg-white p-6"
          >
            <p className="text-brand">★★★★★</p>
            <blockquote className="mt-3 font-display text-lg leading-snug">“{t.quote}”</blockquote>
            <figcaption className="mt-4 text-sm opacity-70">
              {t.name}
              {t.place ? ` · ${t.place}` : ''}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function Faq({ s }: { s: Of<'faq'> }) {
  return (
    <section className="mx-auto max-w-3xl px-4 pt-14 sm:px-6 sm:pt-20">
      <Title center>{s.title}</Title>
      <div className="mt-8 divide-y divide-stone-200 border-y border-stone-200">
        {s.items.map((f) => (
          <details key={f.q} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
              {f.q}
              <span className="text-xl text-brand transition group-open:rotate-45">+</span>
            </summary>
            <div className="prose-store mt-3 text-sm opacity-80">
              <Markdown text={f.a} />
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

function Contact({ s, config }: { s: Of<'contact'>; config: StoreConfig }) {
  const c = config.theme.contact;
  const wa = config.theme.social.whatsapp?.replace(/\D/g, '');
  return (
    <section className="mx-auto max-w-5xl px-4 pt-14 sm:px-6 sm:pt-20">
      <Title>{s.title}</Title>
      {s.text && <p className="mt-3 max-w-xl opacity-75">{s.text}</p>}
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {[
          c.phone && { label: 'Call', value: c.phone, href: `tel:${c.phone.replace(/\s/g, '')}` },
          wa && { label: 'WhatsApp', value: `+${wa}`, href: `https://wa.me/${wa}` },
          c.email && { label: 'Email', value: c.email, href: `mailto:${c.email}` },
          c.address && { label: 'Visit', value: c.address },
          c.hours && { label: 'Hours', value: c.hours },
        ]
          .filter((x): x is { label: string; value: string; href?: string } => !!x)
          .map((x) => (
            <div key={x.label} className="rounded-store border border-stone-200 bg-white p-5">
              <p className="text-xs font-semibold tracking-[0.2em] text-brand uppercase">{x.label}</p>
              {x.href ? (
                <a href={x.href} className="mt-2 block text-lg hover:underline">
                  {x.value}
                </a>
              ) : (
                <p className="mt-2 text-lg whitespace-pre-line">{x.value}</p>
              )}
            </div>
          ))}
      </div>
      {s.showMap && (s.mapQuery || c.address) && (
        <iframe
          title="Map"
          className="mt-6 h-80 w-full rounded-store border-0"
          loading="lazy"
          src={`https://maps.google.com/maps?q=${encodeURIComponent(s.mapQuery || c.address || '')}&output=embed`}
        />
      )}
    </section>
  );
}

async function Offers({ s }: { s: Of<'offers'> }) {
  const offers = await (await getStoreApi()).store.offers();
  if (!offers.length) return null;
  return (
    <section className={wrap}>
      <Title>{s.title}</Title>
      {s.text && <p className="mt-3 max-w-xl opacity-75">{s.text}</p>}
      <div className="mt-8">
        <OfferCards offers={offers.slice(0, 6)} />
      </div>
    </section>
  );
}

async function Posts({ s }: { s: Of<'posts'> }) {
  const blog = await (await getStoreApi()).store.blog({ tag: s.tag || undefined, pageSize: s.limit ?? 3 });
  if (!blog.items.length) return null;
  return (
    <section className={wrap}>
      <div className="flex items-end justify-between gap-4">
        <Title>{s.title}</Title>
        <Link
          href={s.tag ? `/blog?tag=${encodeURIComponent(s.tag)}` : '/blog'}
          className="text-sm font-medium text-brand hover:underline"
        >
          All stories →
        </Link>
      </div>
      <div className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {blog.items.map((p) => (
          <PostCard key={p.slug} post={p} />
        ))}
      </div>
    </section>
  );
}

/** Renders a page's sections in order. Unknown or empty sections are skipped. */
export function Sections({ sections, config }: { sections: StoreSection[]; config: StoreConfig }) {
  return (
    <>
      {sections.map((s) => {
        switch (s.type) {
          case 'hero':
            return <Hero key={s.id} slides={s.slides} height={s.height} autoplaySeconds={s.autoplaySeconds} />;
          case 'banner':
            return <Banner key={s.id} s={s} />;
          case 'categories':
            return <Categories key={s.id} s={s} />;
          case 'products':
            return <Products key={s.id} s={s} config={config} />;
          case 'features':
            return <Features key={s.id} s={s} />;
          case 'imageText':
            return <ImageText key={s.id} s={s} />;
          case 'text':
            return <Text key={s.id} s={s} />;
          case 'gallery':
            return <Gallery key={s.id} s={s} />;
          case 'testimonials':
            return <Testimonials key={s.id} s={s} />;
          case 'faq':
            return <Faq key={s.id} s={s} />;
          case 'contact':
            return <Contact key={s.id} s={s} config={config} />;
          case 'offers':
            return <Offers key={s.id} s={s} />;
          case 'posts':
            return <Posts key={s.id} s={s} />;
          default:
            return null;
        }
      })}
    </>
  );
}
