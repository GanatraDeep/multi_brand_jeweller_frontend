import type {
  Category,
  Company,
  Me,
  Paged,
  Product,
  ProductInput,
  ListingInput,
  Purchase,
  PurchaseInput,
  Sale,
  SaleInput,
  StockList,
  StoreCategory,
  StoreConfig,
  StoreProduct,
  StoreSort,
  Storefront,
  StorefrontInput,
} from './types';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly body: unknown,
  ) {
    super(message);
  }
}

type Query = Record<string, string | number | boolean | undefined>;

export interface ClientOptions {
  baseUrl: string;
  /** Bearer token for admin routes. */
  getToken?: () => string | null | undefined;
  /** Company for company-scoped routes (purchases, sales). */
  getCompanyId?: () => string | null | undefined;
  /** Extra headers on every request, e.g. X-Storefront-Host for the storefront server. */
  headers?: Record<string, string>;
  fetch?: typeof fetch;
  /** Passed to fetch, e.g. { next: { revalidate: 60 } } in Next.js. */
  init?: RequestInit;
}

export function buildUrl(baseUrl: string, path: string, query?: Query): string {
  const url = new URL(path.replace(/^\//, ''), baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  }
  return url.toString();
}

function errorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === 'object' && 'message' in body) {
    const m = (body as { message: unknown }).message;
    if (typeof m === 'string') return m;
    if (Array.isArray(m)) return m.join(', ');
  }
  return fallback;
}

export function createApiClient(opts: ClientOptions) {
  const doFetch = opts.fetch ?? fetch;

  async function request<T>(method: string, path: string, body?: unknown, query?: Query): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers };
    const token = opts.getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;
    const companyId = opts.getCompanyId?.();
    if (companyId) headers['X-Company-Id'] = companyId;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const res = await doFetch(buildUrl(opts.baseUrl, path, query), {
      ...opts.init,
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : undefined;
    if (!res.ok) throw new ApiError(res.status, errorMessage(data, res.statusText), data);
    return data as T;
  }

  return {
    request,
    auth: {
      login: (email: string, password: string) =>
        request<{ accessToken: string }>('POST', '/auth/login', { email, password }),
      me: () => request<Me>('GET', '/auth/me'),
    },
    companies: {
      list: () => request<Company[]>('GET', '/admin/companies'),
    },
    storefronts: {
      list: () => request<Storefront[]>('GET', '/admin/storefronts'),
      create: (body: StorefrontInput) => request<Storefront>('POST', '/admin/storefronts', body),
      update: (id: string, body: Partial<StorefrontInput>) =>
        request<Storefront>('PATCH', `/admin/storefronts/${id}`, body),
    },
    categories: {
      list: () => request<Category[]>('GET', '/admin/categories'),
      create: (body: {
        name: string;
        slug: string;
        skuPrefix: string;
        attributes?: { name: string; values?: string[] }[];
      }) => request<Category>('POST', '/admin/categories', body),
    },
    products: {
      list: (q: { search?: string; categoryId?: string; page?: number; pageSize?: number } = {}) =>
        request<Paged<Product>>('GET', '/admin/products', undefined, q),
      get: (id: string) => request<Product>('GET', `/admin/products/${id}`),
      create: (body: ProductInput) => request<Product>('POST', '/admin/products', body),
      setListing: (id: string, body: ListingInput) => request<Product>('PUT', `/admin/products/${id}/listings`, body),
    },
    inventory: {
      stock: (
        q: { search?: string; categoryId?: string; outOfStock?: boolean; page?: number; pageSize?: number } = {},
      ) => request<StockList>('GET', '/admin/inventory/stock', undefined, q),
    },
    purchases: {
      list: (q: { page?: number; pageSize?: number } = {}) =>
        request<Purchase[]>('GET', '/admin/purchases', undefined, q),
      create: (body: PurchaseInput) => request<Purchase>('POST', '/admin/purchases', body),
    },
    sales: {
      list: (q: { page?: number; pageSize?: number } = {}) => request<Sale[]>('GET', '/admin/sales', undefined, q),
      create: (body: SaleInput) => request<Sale>('POST', '/admin/sales', body),
      cancel: (id: string, reason?: string) => request<Sale>('POST', `/admin/sales/${id}/cancel`, { reason }),
    },
    store: {
      config: () => request<StoreConfig>('GET', '/store/config'),
      categories: () => request<StoreCategory[]>('GET', '/store/categories'),
      products: (q: { category?: string; search?: string; sort?: StoreSort; page?: number; pageSize?: number } = {}) =>
        request<Paged<StoreProduct>>('GET', '/store/products', undefined, q),
      product: (sku: string) => request<StoreProduct>('GET', `/store/products/${encodeURIComponent(sku)}`),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
