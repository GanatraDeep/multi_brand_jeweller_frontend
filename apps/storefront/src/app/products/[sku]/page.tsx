import { ApiError } from '@jeweller/api';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AddToBag } from '@/components/bag/AddToBag';
import { offersFor, ProductOffers } from '@/components/Offers';
import { PrivateGate } from '@/components/private/PrivateGate';
import { Price } from '@/components/Price';
import { getStoreApi, getStoreConfig, isB2B, isLocked } from '@/lib/store';

type Params = Promise<{ sku: string }>;

async function loadProduct(sku: string) {
  try {
    return await (await getStoreApi()).store.product(sku);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const config = await getStoreConfig();
  if (!config || isLocked(config)) return { title: 'Shop' };
  const product = await loadProduct((await params).sku);
  return { title: product.name, description: product.description ?? undefined };
}

export default async function ProductPage({ params }: { params: Params }) {
  const config = await getStoreConfig();
  if (!config) return null;
  if (isLocked(config))
    return <PrivateGate config={config} next={`/products/${encodeURIComponent((await params).sku)}`} />;
  const product = await loadProduct((await params).sku);
  const offers = offersFor(await (await getStoreApi()).store.offers(), product);
  const b2b = isB2B(config);
  const whatsapp = (
    config.theme.social.whatsapp ?? (typeof config.settings.whatsapp === 'string' ? config.settings.whatsapp : '')
  ).replace(/\D/g, '');
  const enquiry = encodeURIComponent(`Hi ${config.name}, I'm interested in ${product.name} (${product.sku}).`);

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 sm:pt-10">
      <nav className="mb-6 flex items-center gap-2 text-xs tracking-wide text-stone-400" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-stone-700">
          Home
        </Link>
        <span>/</span>
        <Link href={`/shop/${product.category.slug}`} className="hover:text-stone-700">
          {product.category.name}
        </Link>
        <span>/</span>
        <span className="truncate text-stone-600">{product.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        {/* Phones: swipeable images. Desktop: two-column grid. */}
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0">
          {product.images.length === 0 && (
            <div className="aspect-[4/5] w-full shrink-0 rounded-3xl bg-gradient-to-br from-stone-100 to-stone-200 sm:col-span-2" />
          )}
          {product.images.map((img, i) => (
            <img
              key={img.url}
              src={img.url}
              alt={img.alt}
              className={`aspect-[4/5] w-[85%] shrink-0 snap-center rounded-3xl object-cover sm:w-full ${i === 0 ? 'sm:col-span-2' : ''}`}
            />
          ))}
        </div>

        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="text-xs font-semibold tracking-[0.25em] text-brand uppercase">{product.category.name}</p>
          <h1 className="mt-3 font-display text-3xl leading-tight font-light sm:text-5xl">{product.name}</h1>
          <p className="mt-2 font-mono text-xs text-stone-400">SKU {product.sku}</p>
          <div className="mt-6">
            <Price product={product} large />
            {!b2b && <p className="mt-1 text-xs text-stone-500">Inclusive of all taxes</p>}
          </div>
          <ProductOffers offers={offers} />

          <div className="mt-6 flex flex-wrap gap-2 text-sm">
            <span
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 ${product.inStock ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}
            >
              <span className={`size-1.5 rounded-full ${product.inStock ? 'bg-emerald-500' : 'bg-red-500'}`} />
              {product.inStock ? 'In stock, ready to ship' : 'Sold out'}
            </span>
            {b2b && (
              <span className="rounded-full bg-brand-soft px-3 py-1.5 text-brand-deep">
                Minimum order {product.moq} pieces
              </span>
            )}
          </div>

          {config.checkout.enabled ? (
            <div className="mt-8">
              <AddToBag product={product} />
            </div>
          ) : (
            product.variants.length > 1 && (
              <div className="mt-8">
                <p className="text-xs font-semibold tracking-[0.18em] text-stone-500 uppercase">Available in</p>
                <ul className="mt-3 flex flex-wrap gap-2 text-sm">
                  {product.variants.map((v) => (
                    <li
                      key={v.sku}
                      className={`rounded-full px-4 py-2 ring-1 ${v.inStock ? 'bg-white ring-stone-300' : 'text-stone-400 line-through ring-stone-200'}`}
                    >
                      {Object.values(v.attributes).join(' / ') || v.sku}
                    </li>
                  ))}
                </ul>
              </div>
            )
          )}

          {whatsapp && (
            <a
              href={`https://wa.me/${whatsapp}?text=${enquiry}`}
              target="_blank"
              rel="noreferrer"
              className={
                config.checkout.enabled
                  ? 'mt-4 flex h-12 w-full items-center justify-center gap-2 text-sm font-medium text-stone-600 hover:text-brand'
                  : 'mt-10 flex h-14 w-full items-center justify-center rounded-full bg-brand text-sm font-semibold tracking-wide text-white shadow-lg transition hover:bg-brand-deep'
              }
            >
              {config.checkout.enabled
                ? 'Questions? Ask us on WhatsApp'
                : b2b
                  ? 'Order on WhatsApp'
                  : 'Ask on WhatsApp'}
            </a>
          )}

          {product.description && (
            <details open className="group mt-10 border-t border-stone-200 pt-6">
              <summary className="flex cursor-pointer items-center justify-between text-sm font-semibold tracking-wide">
                Description <span className="text-stone-400 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-4 text-sm leading-relaxed whitespace-pre-line text-stone-600">{product.description}</p>
            </details>
          )}
          <details className="group mt-4 border-t border-stone-200 pt-6">
            <summary className="flex cursor-pointer items-center justify-between text-sm font-semibold tracking-wide">
              {b2b ? 'Shipping & trade terms' : 'Care & returns'}{' '}
              <span className="text-stone-400 transition group-open:rotate-45">+</span>
            </summary>
            <p className="mt-4 text-sm leading-relaxed text-stone-600">
              {b2b
                ? 'Ready stock dispatches within 48 hours across India. GST invoice with every order. Mix designs freely once each meets its minimum quantity.'
                : 'Keep away from water, perfume and lotions. Store in the pouch provided. Unused pieces can be returned within 7 days of delivery.'}
            </p>
          </details>
        </div>
      </div>
    </div>
  );
}
