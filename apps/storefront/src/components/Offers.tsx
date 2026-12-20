import type { StoreOffer } from '@jeweller/api';
import { CopyCode } from './CopyCode';

const until = (iso: string) => `Ends ${new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;

/** Big cards for the running offers: the headline, the conditions and the code to copy. */
export function OfferCards({ offers }: { offers: StoreOffer[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {offers.map((o, i) => (
        <div
          key={o.id}
          className={`relative overflow-hidden rounded-store p-6 ${i === 0 ? 'bg-brand text-white' : 'border border-stone-200 bg-white'}`}
        >
          <p className={`text-xs font-semibold tracking-[0.2em] uppercase ${i === 0 ? 'text-white/70' : 'text-brand'}`}>
            {o.kind === 'AUTOMATIC' ? 'On now' : o.firstOrderOnly ? 'First order' : 'Use code'}
          </p>
          <p className="mt-2 font-display text-2xl leading-snug">{o.name}</p>
          <p className={`mt-1 text-sm ${i === 0 ? 'text-white/80' : 'opacity-70'}`}>
            {o.summary}
            {o.kind === 'AUTOMATIC' ? '. Applied in your bag automatically.' : '.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            {o.code ? <CopyCode code={o.code} light={i === 0} /> : <span />}
            {o.endsAt && (
              <span className={`text-xs ${i === 0 ? 'text-white/70' : 'opacity-60'}`}>{until(o.endsAt)}</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Offers that apply to one design, for its product page. */
export function offersFor(offers: StoreOffer[], product: { sku: string; category: { slug: string } }) {
  return offers.filter(
    (o) =>
      o.scope === 'ALL' ||
      (o.scope === 'CATEGORIES' && o.categorySlugs.includes(product.category.slug)) ||
      (o.scope === 'PRODUCTS' && o.productSkus.some((s) => s.toUpperCase() === product.sku.toUpperCase())),
  );
}

/** Compact list under the price on a product page. */
export function ProductOffers({ offers }: { offers: StoreOffer[] }) {
  if (!offers.length) return null;
  return (
    <div className="mt-6 rounded-store border border-dashed border-brand/40 bg-brand-soft/40 p-4">
      <p className="text-xs font-semibold tracking-[0.18em] text-brand uppercase">Offers for you</p>
      <ul className="mt-3 space-y-3">
        {offers.slice(0, 4).map((o) => (
          <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              <strong className="font-semibold">{o.name}:</strong> {o.summary}
            </span>
            {o.code && <CopyCode code={o.code} />}
          </li>
        ))}
      </ul>
    </div>
  );
}
