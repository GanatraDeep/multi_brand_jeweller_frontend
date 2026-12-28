import { type PurchaseLineInput, type Pricing, type Storefront, toNumber } from '@jeweller/api';
import { type PriceDraft, pricesToSend, resolvePrices } from '../lib/catalogue';
import { BrandPrices } from './BrandPrices';
import type { Line, SkuInfo } from './LineItems';

const draftOf = (l: Line): PriceDraft => ({
  price: l.salePrice ?? '',
  cost: l.price || l.priceTouched ? l.price : undefined,
  brandPrices: l.brandPrices ?? {},
});

export const resolveLine = (l: Line, info: SkuInfo | undefined, pricing: Pricing, storefronts: Storefront[]) =>
  resolvePrices(draftOf(l), pricing, info?.product.category.id, storefronts);

export function toPurchaseLine(
  l: Line,
  info: SkuInfo | undefined,
  pricing: Pricing,
  storefronts: Storefront[],
  canPrice: boolean,
): PurchaseLineInput {
  const resolved = resolveLine(l, info, pricing, storefronts);
  const prices = l.salePrice && canPrice ? pricesToSend(draftOf(l), resolved) : [];
  return {
    sku: l.sku,
    quantity: Number(l.quantity),
    unitCost: Number(resolved.cost),
    weightGrams: l.weight ? Number(l.weight) : undefined,
    salePrice: l.salePrice ? Number(l.salePrice) : undefined,
    prices: prices.length ? prices : undefined,
  };
}

/** Weight and sale price of an item already in the catalogue; a new sale price updates every brand by the rules. */
export function PurchaseLineExtra({
  line,
  info,
  onChange,
  pricing,
  storefronts,
  canPrice,
}: {
  line: Line;
  info: SkuInfo | undefined;
  onChange: (patch: Partial<Line>) => void;
  pricing: Pricing;
  storefronts: Storefront[];
  canPrice: boolean;
}) {
  const resolved = resolveLine(line, info, pricing, storefronts);
  const listing = (id: string | undefined) => info?.product.storefronts.find((l) => l.storefrontId === id);
  const now = (id: string | undefined) => {
    const l = listing(id);
    return l ? `Now ${toNumber(l.price)}` : 'Not sold here';
  };
  const discounted = info?.product.storefronts.filter((l) => toNumber(l.discountPercent) > 0) ?? [];
  const weight = info?.product.weightGrams;
  return (
    <div className="mt-3 space-y-3 border-t border-ink-100 pt-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-xs text-ink-500">{resolved.base?.name ?? 'Base'} sale price (₹)</span>
          <input
            className="input h-9"
            type="number"
            min="0"
            step="0.01"
            placeholder={now(resolved.base?.id)}
            value={line.salePrice ?? ''}
            onChange={(e) => onChange({ salePrice: e.target.value })}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs text-ink-500">Weight (g)</span>
          <input
            className="input h-9"
            type="number"
            min="0.001"
            step="0.001"
            placeholder={weight ? String(toNumber(weight)) : 'Per piece'}
            value={line.weight ?? ''}
            onChange={(e) => onChange({ weight: e.target.value })}
          />
        </label>
      </div>
      {line.salePrice &&
        (canPrice ? (
          <>
            <BrandPrices
              resolved={resolved}
              brandPrices={line.brandPrices ?? {}}
              onChange={(brandPrices) => onChange({ brandPrices })}
              placeholder={now}
            />
            <p className="text-xs text-ink-500">
              Saving changes the product's price on these brands. An empty box keeps the price it has now.
              {discounted.length > 0 &&
                ` Discounts still apply on ${discounted.map((l) => l.storefront.name).join(', ')}.`}
            </p>
          </>
        ) : (
          <p className="text-xs text-ink-500">Kept on the bill. You don't have permission to change selling prices.</p>
        ))}
    </div>
  );
}
