import type { CheckoutAddress } from './design';
import type { Paged } from './types';

/** ENDED: approved, but its time is over. */
export type AccessStatus = 'PENDING' | 'APPROVED' | 'ENDED' | 'REJECTED' | 'REVOKED';
export type OrderRequestStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

// ───────────── Website ─────────────

/** Where a visitor of the website stands with a private brand. */
export interface StoreAccessState {
  private: boolean;
  /** Whether this visitor may see products and prices. */
  open: boolean;
  status: AccessStatus | 'NONE';
  via: 'account' | 'link' | null;
  expiresAt: string | null;
  requestedAt: string | null;
  note: string | null;
  allowRequests: boolean;
  welcome: string;
  customer: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    gstin: string | null;
    businessName: string | null;
    city: string | null;
  } | null;
}

export interface AccessRequestInput {
  name: string;
  phone: string;
  businessName?: string;
  city?: string;
  gstin?: string;
  message?: string;
}

export interface OrderRequestLine {
  sku: string;
  productSku: string;
  name: string;
  variant: string;
  imageUrl: string | null;
  quantity: number;
  unitPrice: number;
  discount: number;
  lineTotal: number;
}

export interface OrderRequestSummary {
  number: string;
  token: string;
  status: OrderRequestStatus;
  createdAt: string;
  designs: number;
  pieces: number;
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  total: number;
}

export interface StoreOrderRequest extends OrderRequestSummary {
  contact: { name: string; phone: string; email?: string };
  address: CheckoutAddress;
  items: OrderRequestLine[];
  codes: string[];
  note: string | null;
  reply: string | null;
  decidedAt: string | null;
  /** The order it became. */
  order: { number: string; token: string | null } | null;
}

export interface OrderRequestInput {
  items: { sku: string; quantity: number }[];
  code?: string | null;
  contact: { name: string; phone: string; email?: string; businessName?: string };
  address: CheckoutAddress;
  note?: string;
  cartToken?: string;
}

// ───────────── Admin ─────────────

export interface PrivateStoreSettings {
  isPrivate: boolean;
  allowRequests: boolean;
  welcome: string;
  notifyEmails: string[];
}
export interface PrivateStoreSettingsView extends PrivateStoreSettings {
  siteUrl: string | null;
  /** False when no mailbox is set up, so customers can't get a sign-in code. */
  emailReady: boolean;
}

export interface StoreAccess {
  id: string;
  status: AccessStatus;
  customer: { id: string; name: string; email: string | null; phone: string | null; gstin: string | null };
  businessName: string | null;
  city: string | null;
  message: string | null;
  /** Set on temporary accounts. */
  loginId: string | null;
  expiresAt: string | null;
  requestedAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  note: string | null;
  lastSeenAt: string | null;
  orders: number;
  requests: number;
}

/** The password is shown this once. */
export interface NewLogin {
  access: StoreAccess;
  loginId: string;
  password: string;
}

export interface StoreAccessLink {
  id: string;
  label: string;
  status: 'LIVE' | 'ENDED' | 'REVOKED';
  url: string | null;
  expiresAt: string;
  createdBy: string;
  createdAt: string;
  lastUsedAt: string | null;
  requests: number;
}

export interface OrderRequestRow extends Omit<OrderRequestSummary, 'token'> {
  id: string;
  contact: { name: string; phone: string; email?: string; businessName?: string };
  addressText: string | null;
  customer: { id: string; name: string; email: string | null; phone: string | null } | null;
  link: { id: string; label: string } | null;
  sale: { id: string; number: string } | null;
  decidedAt: string | null;
  decidedBy: string | null;
}
export interface OrderRequestDetail extends OrderRequestRow {
  offers: { id: string; name: string; code: string | null; amount: number }[];
  note: string | null;
  reply: string | null;
  /** `stock` is null when stock is not tracked or the request is decided. */
  lines: (OrderRequestLine & { stock: number | null })[];
}

/** What waits per brand; null where this person may not see it. */
export interface PrivateStoreSummary {
  storefrontId: string;
  isPrivate: boolean;
  access: number | null;
  orders: number | null;
}

type Query = Record<string, string | number | boolean | undefined>;
type RequestFn = <T>(method: string, path: string, body?: unknown, query?: Query) => Promise<T>;
interface PageQuery {
  page?: number;
  pageSize?: number;
  search?: string;
}

/** For the office. `sf` is the brand's storefront id. */
export const privateStoreApi = (request: RequestFn) => {
  const at = (sf: string, path: string) => `/admin/storefronts/${sf}/access${path}`;
  return {
    summary: () => request<PrivateStoreSummary[]>('GET', '/admin/store-access/summary'),
    settings: (sf: string) => request<PrivateStoreSettingsView>('GET', at(sf, '/settings')),
    /** Owner only. */
    saveSettings: (sf: string, body: PrivateStoreSettings) =>
      request<PrivateStoreSettingsView>('PUT', at(sf, '/settings'), body),
    customers: (sf: string, q: PageQuery & { status?: AccessStatus; temporary?: boolean } = {}) =>
      request<Paged<StoreAccess>>('GET', at(sf, '/customers'), undefined, { ...q }),
    /** Lets someone in, or changes until when. Null: until it is taken back. */
    approve: (sf: string, id: string, expiresAt: string | null) =>
      request<StoreAccess>('POST', at(sf, `/customers/${id}/approve`), { expiresAt }),
    reject: (sf: string, id: string, note?: string) =>
      request<StoreAccess>('POST', at(sf, `/customers/${id}/reject`), { note }),
    revoke: (sf: string, id: string) => request<StoreAccess>('POST', at(sf, `/customers/${id}/revoke`), {}),
    newPassword: (sf: string, id: string) => request<NewLogin>('POST', at(sf, `/customers/${id}/password`), {}),
    createAccount: (sf: string, body: { name: string; phone?: string; expiresAt: string }) =>
      request<NewLogin>('POST', at(sf, '/accounts'), body),
    links: (sf: string) => request<StoreAccessLink[]>('GET', at(sf, '/links')),
    createLink: (sf: string, body: { label: string; expiresAt: string }) =>
      request<StoreAccessLink>('POST', at(sf, '/links'), body),
    extendLink: (sf: string, id: string, expiresAt: string) =>
      request<StoreAccessLink>('PATCH', at(sf, `/links/${id}`), { expiresAt }),
    endLink: (sf: string, id: string) => request<StoreAccessLink>('POST', at(sf, `/links/${id}/revoke`), {}),
    orders: (sf: string, q: PageQuery & { status?: OrderRequestStatus } = {}) =>
      request<Paged<OrderRequestRow>>('GET', at(sf, '/orders'), undefined, { ...q }),
    order: (sf: string, id: string) => request<OrderRequestDetail>('GET', at(sf, `/orders/${id}`)),
    /** `items` holds only changed quantities; 0 takes a line off. */
    accept: (sf: string, id: string, body: { items: { sku: string; quantity: number }[]; reply?: string }) =>
      request<OrderRequestDetail>('POST', at(sf, `/orders/${id}/accept`), body),
    decline: (sf: string, id: string, reply?: string) =>
      request<OrderRequestDetail>('POST', at(sf, `/orders/${id}/reject`), { reply }),
  };
};
