import 'server-only';
import { ApiError, createApiClient, type StoreConfig } from '@jeweller/api';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';

export const BRAND_COOKIE = 'brand';
/** httpOnly cookie holding the signed-in customer's token for this brand. */
export const CUSTOMER_COOKIE = 'customer';

/** httpOnly cookie holding the signed-in affiliate's token for this brand. */
export const AFFILIATE_COOKIE = 'affiliate';
/** httpOnly cookie with the code of the affiliate whose link brought this shopper here. */
export const REF_COOKIE = 'ref';

/** httpOnly cookie with the temporary link that opened a private store for this visitor. */
export const ACCESS_COOKIE = 'store_access';

export const brandOverrideAllowed = () => process.env.ALLOW_BRAND_OVERRIDE === 'true';

/**
 * API client for the brand serving this request. The brand comes from the request's host
 * (each brand domain points at this one app), or from the `brand` cookie when overrides are allowed.
 */
/** Headers that tell the API which brand this request is for. */
export async function brandHeaders(): Promise<Record<string, string>> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? '';
  const brand = brandOverrideAllowed() ? (await cookies()).get(BRAND_COOKIE)?.value : undefined;
  return brand ? { 'X-Storefront': brand } : { 'X-Storefront-Host': host };
}

export const apiUrl = () => process.env.API_URL ?? 'http://localhost:3000';

/** Headers that tell the API who is visiting: the signed-in customer, and the link that let them in. */
export async function visitorHeaders(): Promise<Record<string, string>> {
  const jar = await cookies();
  const token = jar.get(CUSTOMER_COOKIE)?.value;
  const link = jar.get(ACCESS_COOKIE)?.value;
  return { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(link ? { 'X-Store-Access': link } : {}) };
}

/** The store as this visitor may see it; a private brand's products come only to people it let in. */
export const getStoreApi = cache(async () =>
  createApiClient({
    baseUrl: apiUrl(),
    headers: { ...(await brandHeaders()), ...(await visitorHeaders()) },
    // Prices and stock change often; always read fresh data.
    init: { cache: 'no-store' },
  }),
);

/** The store API, and whether there is a customer sign-in to try. */
export const getCustomerApi = cache(async () => ({
  signedIn: !!(await cookies()).get(CUSTOMER_COOKIE)?.value,
  api: await getStoreApi(),
}));

/** The affiliate's own panel; `signedIn` says whether there is a token to try. */
export const getAffiliateApi = cache(async () => {
  const token = (await cookies()).get(AFFILIATE_COOKIE)?.value;
  const client = createApiClient({
    baseUrl: apiUrl(),
    headers: { ...(await brandHeaders()), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    init: { cache: 'no-store' },
  });
  return { signedIn: !!token, api: client.store.affiliate };
});

/** The signed-in affiliate, or null when nobody is signed in or their sign-in has ended. */
export const getAffiliate = cache(async () => {
  const { signedIn, api } = await getAffiliateApi();
  if (!signedIn) return null;
  try {
    return await api.me();
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
});

/** Address this website is being visited on, e.g. "https://brand.com". */
export async function siteOrigin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? '';
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  return `${h.get('x-forwarded-proto')?.split(',')[0] ?? (local ? 'http' : 'https')}://${host}`;
}

/** Storefront config for this request, or null when no brand serves this host. */
export const getStoreConfig = cache(async (): Promise<StoreConfig | null> => {
  try {
    return await (await getStoreApi()).store.config();
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
});

// `access` is missing while an API from before private stores is still running.
/** Orders go to the brand as requests, without payment. */
export const isPrivate = (c: StoreConfig) => !!c.access?.private;
/** The brand is private and this visitor may not see its products. */
export const isLocked = (c: StoreConfig) => isPrivate(c) && !c.access.open;

export const isB2B = (c: StoreConfig) => c.businessModel !== 'D2C';
