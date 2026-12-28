import { type CatalogueSettings, calculatePrices, type Pricing, type Storefront } from '@jeweller/api';
import { useQuery } from '@tanstack/react-query';
import { api } from './api';
import { useSession } from './session';

/** The owner's price rules, pieces per label and product-adding setting; plain defaults until they load. */
export function useCatalogueSettings(): CatalogueSettings & { isPending: boolean } {
  const { storefronts } = useSession();
  const q = useQuery({ queryKey: ['catalogue-settings'], queryFn: api.catalogueSettings.get, staleTime: 60_000 });
  const fallback: CatalogueSettings = {
    directProductAdd: true,
    pricing: { baseStorefrontId: storefronts[0]?.id ?? null, rules: { cost: null, brands: {} }, categories: [] },
    piecesPerLabel: {},
  };
  return { ...(q.data ?? fallback), isPending: q.isPending };
}

/** Whether this person may change selling prices (products are shared, so any company's permission counts). */
export function useCanPrice() {
  const { me } = useSession();
  return me.isSuperAdmin || me.memberships.some((m) => m.isCompanyAdmin || m.permissions.includes('prices.write'));
}

/** Prices being typed. A cost or brand price left undefined follows the rules; an empty string is left blank. */
export interface PriceDraft {
  /** Sale price on the base brand. */
  price: string;
  cost?: string;
  brandPrices: Record<string, string>;
}

export interface ResolvedPrices {
  base?: Storefront;
  cost: string;
  costAuto: boolean;
  /** Every brand but the base one. */
  brands: { storefront: Storefront; value: string; auto: boolean }[];
}

/** What each price box shows: what was typed, or else what the rules give. */
export function resolvePrices(
  draft: PriceDraft,
  pricing: Pricing,
  categoryId: string | undefined,
  storefronts: Storefront[],
  /** Give brands without a rule the base price, as new designs on a purchase do. */
  sameWithoutRule = false,
): ResolvedPrices {
  const calculated = draft.price === '' ? undefined : calculatePrices(pricing, categoryId, Number(draft.price));
  const show = (n: number | undefined) => (n === undefined ? '' : String(n));
  return {
    base: storefronts.find((s) => s.id === pricing.baseStorefrontId),
    cost: draft.cost ?? show(calculated?.cost),
    costAuto: draft.cost === undefined && calculated?.cost !== undefined,
    brands: storefronts
      .filter((s) => s.id !== pricing.baseStorefrontId)
      .map((storefront) => {
        const typed = draft.brandPrices[storefront.id];
        const auto =
          calculated?.brands[storefront.id] ?? (sameWithoutRule && calculated ? Number(draft.price) : undefined);
        return { storefront, value: typed ?? show(auto), auto: typed === undefined && auto !== undefined };
      }),
  };
}

/** The filled-in sale prices, base brand first, ready to send. */
export const pricesToSend = (draft: PriceDraft, r: ResolvedPrices) => [
  ...(r.base && draft.price !== '' ? [{ storefrontId: r.base.id, price: Number(draft.price) }] : []),
  ...r.brands.filter((b) => b.value !== '').map((b) => ({ storefrontId: b.storefront.id, price: Number(b.value) })),
];

/** Labels for some pieces when one label covers several; a part-filled box still gets one. */
export const labelsFor = (pieces: number, piecesPerLabel: number) => Math.ceil(pieces / Math.max(1, piecesPerLabel));
