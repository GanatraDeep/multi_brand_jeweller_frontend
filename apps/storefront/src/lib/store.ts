import 'server-only';
import { ApiError, createApiClient, type StoreConfig } from '@jeweller/api';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';

export const BRAND_COOKIE = 'brand';

export const brandOverrideAllowed = () => process.env.ALLOW_BRAND_OVERRIDE === 'true';

/**
 * API client for the brand serving this request. The brand comes from the request's host
 * (each brand domain points at this one app), or from the `brand` cookie when overrides are allowed.
 */
export const getStoreApi = cache(async () => {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? '';
  const brand = brandOverrideAllowed() ? (await cookies()).get(BRAND_COOKIE)?.value : undefined;
  return createApiClient({
    baseUrl: process.env.API_URL ?? 'http://localhost:3000',
    headers: brand ? { 'X-Storefront': brand } : { 'X-Storefront-Host': host },
    // Prices and stock change often; always read fresh data.
    init: { cache: 'no-store' },
  });
});

/** Storefront config for this request, or null when no brand serves this host. */
export const getStoreConfig = cache(async (): Promise<StoreConfig | null> => {
  try {
    return await (await getStoreApi()).store.config();
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
});

export const isB2B = (c: StoreConfig) => c.businessModel !== 'D2C';
