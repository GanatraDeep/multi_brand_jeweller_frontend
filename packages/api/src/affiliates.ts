import type { Paged, PaymentStatus, SaleStatus } from './types';

/* ---------- The affiliate program of a brand ---------- */

export type CommissionType = 'PERCENT' | 'FIXED';
export type AffiliateStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED';
export type AffiliatePayoutMethod = 'UPI' | 'BANK';
export type ReferralStatus = 'PENDING' | 'APPROVED' | 'REVERSED';
export type WithdrawalStatus = 'REQUESTED' | 'PAID' | 'REJECTED';

export interface AffiliateMaterial {
  title: string;
  imageUrl: string | null;
  caption: string;
  /** Page of the website the affiliate's link opens, e.g. "/shop/rings". */
  path: string;
}

export interface AffiliateProgramPage {
  title: string;
  intro: string;
  benefits: string[];
  terms: string;
  imageUrl: string | null;
}

export interface AffiliateProgramSettings {
  enabled: boolean;
  /** Anyone can apply on the website; off means only the office adds affiliates. */
  selfRegister: boolean;
  autoApprove: boolean;
  commissionType: CommissionType;
  /** Percent of the sale, or rupees per piece. */
  commissionValue: number;
  cookieDays: number;
  returnDays: number;
  requirePaid: boolean;
  minWithdrawal: number;
  payoutMethods: AffiliatePayoutMethod[];
  allowOwnOrders: boolean;
  coupons: { enabled: boolean; maxPercent: number; fromCommission: boolean };
  page: AffiliateProgramPage;
  panel: {
    notice: string;
    showProducts: boolean;
    helpText: string;
    helpLink: string;
    materials: AffiliateMaterial[];
  };
}

export interface AffiliateProgram {
  settings: AffiliateProgramSettings;
  /** The brand's website, or null without a domain. */
  siteUrl: string | null;
}

export interface AffiliatePayout {
  upiId: string;
  accountName: string;
  accountNumber: string;
  ifsc: string;
  bankName: string;
}

export interface AffiliateBalance {
  /** Can be withdrawn. */
  wallet: number;
  /** Waiting for delivery, payment or the end of the return window. */
  pending: number;
  /** Asked for and not paid yet. */
  inReview: number;
  paidOut: number;
  clicks: number;
  orders: number;
  sales: number;
  earned: number;
}

export interface Affiliate {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  channel: string | null;
  code: string;
  status: AffiliateStatus;
  selfRegistered: boolean;
  commissionType: CommissionType | null;
  commissionValue: number | null;
  /** What applies when no product or category rate does. */
  commission: { type: CommissionType; value: number; isDefault: boolean };
  minWithdrawal: number | null;
  effectiveMinWithdrawal: number;
  payout: AffiliatePayout;
  approvedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  /** Number of products and categories they are limited to; 0 = everything. */
  assignments: number;
  balance: AffiliateBalance;
}

export interface AffiliateDetail extends Affiliate {
  internalNote: string | null;
  link: string | null;
}

export interface AffiliateInput {
  name: string;
  email: string;
  password: string;
  phone?: string | null;
  channel?: string | null;
  code?: string;
}

export interface AffiliateUpdate extends Partial<AffiliateInput> {
  commissionType?: CommissionType | null;
  commissionValue?: number | null;
  minWithdrawal?: number | null;
  internalNote?: string | null;
  payout?: AffiliatePayout;
}

export interface AffiliateOverview {
  active: number;
  pending: number;
  total: number;
  referredOrders: number;
  referredSales: number;
  commission: number;
  withdrawals: { count: number; amount: number };
}

interface Target {
  product: { id: string; sku: string; name: string } | null;
  category: { id: string; name: string } | null;
}
export interface AffiliateRate extends Target {
  id: string;
  type: CommissionType;
  value: number;
}
export interface AffiliateAssignment extends Target {
  id: string;
}

export interface ReferralLine {
  sku: string;
  name: string;
  quantity: number;
  value: number;
  type: CommissionType;
  rate: number;
  commission: number;
}

interface ReferralBase {
  id: string;
  via: 'LINK' | 'COUPON';
  lines: ReferralLine[];
  eligibleValue: number;
  commission: number;
  couponDiscount: number;
  net: number;
  status: ReferralStatus;
  waitingFor: 'DELIVERY' | 'RETURN_WINDOW' | 'PAYMENT' | null;
  availableAt: string | null;
  createdAt: string;
}
export interface Referral extends ReferralBase {
  affiliate: { id: string; name: string; code: string };
  sale: {
    id: string;
    number: string;
    status: SaleStatus;
    paymentStatus: PaymentStatus;
    discountCodes: string[];
  };
}

export interface WalletEntry {
  id: string;
  kind: 'COMMISSION' | 'REVERSAL' | 'ADJUSTMENT' | 'WITHDRAWAL' | 'WITHDRAWAL_RETURNED';
  /** Negative leaves the wallet. */
  amount: number;
  note: string;
  createdBy?: string | null;
  createdAt: string;
}

export interface AffiliateWithdrawal {
  id: string;
  number: number;
  amount: number;
  method: AffiliatePayoutMethod;
  payout: AffiliatePayout;
  status: WithdrawalStatus;
  reference: string | null;
  proofUrl: string | null;
  note: string | null;
  processedAt: string | null;
  createdAt: string;
}
export interface AdminWithdrawal extends AffiliateWithdrawal {
  processedBy: string | null;
  affiliate: { id: string; name: string; code: string; email: string; phone: string | null };
}

export interface AffiliateCoupon {
  id: string;
  code: string;
  type: CommissionType;
  value: number;
  summary: string;
  minOrder: number | null;
  endsAt: string | null;
  usageLimit: number | null;
  usedCount: number;
  discountGiven: number;
  isActive: boolean;
  status: 'active' | 'scheduled' | 'ended' | 'paused' | 'used_up';
  createdAt: string;
}

/* ---------- What the website and the affiliate's own panel read ---------- */

export type PublicAffiliateProgram =
  | { enabled: false }
  | {
      enabled: true;
      selfRegister: boolean;
      autoApprove: boolean;
      commission: { type: CommissionType; value: number };
      cookieDays: number;
      returnDays: number;
      minWithdrawal: number;
      payoutMethods: AffiliatePayoutMethod[];
      coupons: boolean;
      page: AffiliateProgramPage;
    };

export interface AffiliateMe {
  affiliate: Pick<
    Affiliate,
    | 'id'
    | 'name'
    | 'email'
    | 'phone'
    | 'channel'
    | 'code'
    | 'status'
    | 'commission'
    | 'effectiveMinWithdrawal'
    | 'payout'
    | 'approvedAt'
    | 'createdAt'
  >;
  balance: AffiliateBalance;
  link: string | null;
  program: Pick<
    AffiliateProgramSettings,
    'enabled' | 'cookieDays' | 'returnDays' | 'requirePaid' | 'payoutMethods' | 'coupons' | 'panel'
  > & { terms: string };
}

export interface AffiliateActivityDay {
  date: string;
  clicks: number;
  orders: number;
  commission: number;
}

export interface AffiliateProduct {
  sku: string;
  name: string;
  category: { name: string; slug: string };
  imageUrl: string | null;
  price: number;
  rate: { type: CommissionType; value: number };
  /** On one piece at today's price. */
  earns: number;
  link: string | null;
}

export interface AffiliateOrder extends ReferralBase {
  order: { number: string; status: SaleStatus };
}

type Query = Record<string, string | number | boolean | undefined>;
type RequestFn = <T>(method: string, path: string, body?: unknown, query?: Query) => Promise<T>;
interface PageQuery {
  page?: number;
  pageSize?: number;
}

/** For the office. `sf` is the brand's storefront id. */
export const affiliateApi = (request: RequestFn) => {
  const at = (sf: string, path = '') => `/admin/storefronts/${sf}/affiliates${path}`;
  return {
    program: (sf: string) => request<AffiliateProgram>('GET', at(sf, '/program')),
    /** Owner only. */
    saveProgram: (sf: string, body: AffiliateProgramSettings) =>
      request<AffiliateProgram>('PUT', at(sf, '/program'), body),
    overview: (sf: string) => request<AffiliateOverview>('GET', at(sf, '/overview')),
    list: (sf: string, q: PageQuery & { status?: AffiliateStatus; search?: string } = {}) =>
      request<Paged<Affiliate>>('GET', at(sf), undefined, { ...q }),
    get: (sf: string, id: string) => request<AffiliateDetail>('GET', at(sf, `/${id}`)),
    create: (sf: string, body: AffiliateInput) => request<AffiliateDetail>('POST', at(sf), body),
    update: (sf: string, id: string, body: AffiliateUpdate) =>
      request<AffiliateDetail>('PATCH', at(sf, `/${id}`), body),
    setStatus: (sf: string, id: string, status: Exclude<AffiliateStatus, 'PENDING'>) =>
      request<AffiliateDetail>('POST', at(sf, `/${id}/status`), { status }),
    /** Rates every affiliate gets, or one affiliate's own. */
    rates: (sf: string, affiliateId?: string) =>
      request<AffiliateRate[]>('GET', at(sf, '/rates'), undefined, { affiliateId }),
    setRate: (
      sf: string,
      body: {
        affiliateId?: string | null;
        productSku?: string;
        categoryId?: string;
        type: CommissionType;
        value: number;
      },
    ) => request<AffiliateRate[]>('POST', at(sf, '/rates'), body),
    removeRate: (sf: string, rateId: string) => request<void>('DELETE', at(sf, `/rates/${rateId}`)),
    assignments: (sf: string, id: string) => request<AffiliateAssignment[]>('GET', at(sf, `/${id}/assignments`)),
    assign: (sf: string, id: string, body: { productSkus?: string[]; categoryIds?: string[] }) =>
      request<AffiliateAssignment[]>('POST', at(sf, `/${id}/assignments`), body),
    unassign: (sf: string, id: string, assignmentId: string) =>
      request<void>('DELETE', at(sf, `/${id}/assignments/${assignmentId}`)),
    orders: (sf: string, q: PageQuery & { affiliateId?: string; status?: ReferralStatus; search?: string } = {}) =>
      request<Paged<Referral>>('GET', at(sf, '/orders'), undefined, { ...q }),
    wallet: (sf: string, id: string, q: PageQuery = {}) =>
      request<Paged<WalletEntry>>('GET', at(sf, `/${id}/wallet`), undefined, { ...q }),
    /** A negative amount takes money out. The affiliate sees the note. */
    adjust: (sf: string, id: string, body: { amount: number; note: string }) =>
      request<AffiliateDetail>('POST', at(sf, `/${id}/adjust`), body),
    withdrawals: (sf: string, q: PageQuery & { affiliateId?: string; status?: WithdrawalStatus } = {}) =>
      request<Paged<AdminWithdrawal>>('GET', at(sf, '/withdrawals'), undefined, { ...q }),
    payWithdrawal: (
      sf: string,
      withdrawalId: string,
      body: { reference: string; proofUrl?: string | null; note?: string },
    ) => request<{ ok: true }>('POST', at(sf, `/withdrawals/${withdrawalId}/pay`), body),
    rejectWithdrawal: (sf: string, withdrawalId: string, note: string) =>
      request<{ ok: true }>('POST', at(sf, `/withdrawals/${withdrawalId}/reject`), { note }),
    coupons: (sf: string, id: string) => request<AffiliateCoupon[]>('GET', at(sf, `/${id}/coupons`)),
    setCouponActive: (sf: string, id: string, couponId: string, isActive: boolean) =>
      request<AffiliateCoupon[]>('PATCH', at(sf, `/${id}/coupons/${couponId}`), { isActive }),
  };
};

/** For the website: the program page and the signed-in affiliate's panel. Changes go through the site's own proxy. */
export const affiliatePanelApi = (request: RequestFn) => ({
  program: () => request<PublicAffiliateProgram>('GET', '/store/affiliate/program'),
  me: () => request<AffiliateMe>('GET', '/store/affiliate/me'),
  activity: (days = 30) => request<AffiliateActivityDay[]>('GET', '/store/affiliate/activity', undefined, { days }),
  products: (q: PageQuery & { search?: string; category?: string } = {}) =>
    request<Paged<AffiliateProduct>>('GET', '/store/affiliate/products', undefined, { ...q }),
  orders: (q: PageQuery = {}) => request<Paged<AffiliateOrder>>('GET', '/store/affiliate/orders', undefined, { ...q }),
  wallet: (q: PageQuery = {}) => request<Paged<WalletEntry>>('GET', '/store/affiliate/wallet', undefined, { ...q }),
  withdrawals: (q: PageQuery = {}) =>
    request<Paged<AffiliateWithdrawal>>('GET', '/store/affiliate/withdrawals', undefined, { ...q }),
  coupons: () => request<AffiliateCoupon[]>('GET', '/store/affiliate/coupons'),
});

/** "10%" or "₹25 a piece". */
export const formatRate = (r: { type: CommissionType; value: number }) =>
  r.type === 'PERCENT' ? `${r.value}%` : `₹${r.value.toLocaleString('en-IN')} a piece`;
