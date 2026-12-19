// Response shapes of the central API (multi_brand_jeweller_backend).
// Decimal columns arrive as strings (e.g. "180.5"); use toNumber() before arithmetic.

export type Decimal = string;
export type BusinessModel = 'B2B_WHOLESALE' | 'B2B_SEMI_WHOLESALE' | 'D2C';
export type PriceDisplay = 'ACTUAL_AND_DISCOUNTED' | 'DISCOUNTED_ONLY' | 'ACTUAL_ONLY';
export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
export type PaymentMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CARD' | 'CREDIT' | 'OTHER';
export type PaymentStatus = 'PAID' | 'PARTIAL' | 'PENDING' | 'ON_HOLD';
export type SaleSource = 'ERP' | 'WEBSITE' | 'DESKTOP_APP' | 'PHONE' | 'MANUAL';
export type SaleStatus = 'CREATED' | 'PROCESSING' | 'VERIFIED' | 'PACKED' | 'SHIPPED' | 'COMPLETED' | 'CANCELLED';

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Me {
  id: string;
  email: string;
  name: string;
  isSuperAdmin: boolean;
  memberships: { companyId: string; isCompanyAdmin: boolean; permissions: string[] }[];
  companies: { id: string; name: string; slug: string }[];
}

export interface Company {
  id: string;
  name: string;
  slug: string;
  storefronts: { id: string; name: string; slug: string }[];
}

export interface StorefrontTheme {
  colors?: { primary?: string; background?: string; text?: string };
  logoUrl?: string;
  tagline?: string;
  [key: string]: unknown;
}

export interface Storefront {
  id: string;
  companyId: string;
  name: string;
  slug: string;
  businessModel: BusinessModel;
  priceDisplay: PriceDisplay;
  defaultMoq: number;
  theme: StorefrontTheme;
  settings: Record<string, unknown>;
  isActive: boolean;
  domains: { id: string; hostname: string; isPrimary: boolean }[];
  company?: { id: string; name: string };
}

export interface StorefrontInput {
  companyId: string;
  name: string;
  slug: string;
  businessModel: BusinessModel;
  priceDisplay?: PriceDisplay;
  defaultMoq?: number;
  theme?: StorefrontTheme;
  settings?: Record<string, unknown>;
  isActive?: boolean;
  domains?: { hostname: string; isPrimary?: boolean }[];
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  skuPrefix: string;
  skuPadding: number;
  nextSkuNumber: number;
  attributes: { id: string; name: string; values: string[]; sortOrder: number }[];
  _count?: { products: number };
}

export interface ProductVariant {
  id: string;
  sku: string;
  attributes: Record<string, string>;
  stockQuantity: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  status: ProductStatus;
  costPrice: Decimal;
  createdAt: string;
  category: { id: string; name: string; skuPrefix: string };
  images: { id: string; url: string; alt: string | null; sortOrder: number }[];
  variants: ProductVariant[];
  storefronts: {
    storefrontId: string;
    price: Decimal;
    discountPercent: Decimal;
    moq: number | null;
    isVisible: boolean;
    storefront: { id: string; name: string; slug: string };
  }[];
  stockQuantity: number;
}

export interface ListingInput {
  storefrontId: string;
  price: number;
  discountPercent?: number;
  moq?: number | null;
  isVisible?: boolean;
  imageUrls?: string[];
  randomizeImages?: boolean;
}

export interface ProductInput {
  name: string;
  description?: string;
  categoryId: string;
  status?: ProductStatus;
  costPrice?: number;
  images?: { url: string; alt?: string }[];
  variants?: Record<string, string>[];
  listings?: ListingInput[];
}

export interface StockRow {
  variantId: string;
  sku: string;
  attributes: Record<string, string>;
  productId: string;
  productName: string;
  category: string;
  imageUrl: string | null;
  quantity: number;
  costPrice: number;
  value: number;
}

export interface StockList extends Paged<StockRow> {
  summary: { totalPieces: number; totalValue: number };
}

export interface PurchaseInput {
  supplierId?: string;
  supplierName?: string;
  purchaseDate?: string;
  items: { sku: string; quantity: number; unitCost: number }[];
  amountPaid?: number;
  paymentMethod?: PaymentMethod;
  notes?: string;
}

export interface Purchase {
  id: string;
  number: string;
  purchaseDate: string;
  total: Decimal;
  amountPaid: Decimal;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  supplier: { name: string } | null;
  createdBy: { name: string };
}

export interface SaleInput {
  source?: SaleSource;
  storefrontId?: string;
  customerId?: string;
  customer?: { name: string; phone?: string; email?: string };
  saleDate?: string;
  items: { sku: string; quantity: number; unitPrice?: number; discount?: number }[];
  amountPaid?: number;
  paymentMethod?: PaymentMethod;
  salesPersonId?: string;
  notes?: string;
}

export interface Sale {
  id: string;
  number: string;
  source: SaleSource;
  status: SaleStatus;
  saleDate: string;
  total: Decimal;
  amountPaid: Decimal;
  paymentStatus: PaymentStatus;
  customer: { name: string } | null;
  storefront: { name: string } | null;
  salesPerson: { name: string } | null;
}

// ── Public storefront API ──

export interface StoreConfig {
  id: string;
  name: string;
  slug: string;
  businessModel: BusinessModel;
  priceDisplay: PriceDisplay;
  defaultMoq: number;
  theme: StorefrontTheme;
  settings: Record<string, unknown>;
}

export interface StoreCategory {
  id: string;
  name: string;
  slug: string;
  attributes: { name: string; values: string[] }[];
}

export interface StoreProduct {
  sku: string;
  name: string;
  description: string | null;
  category: { name: string; slug: string };
  isNew: boolean;
  price: number;
  finalPrice: number;
  compareAtPrice: number | null;
  discountPercent: number;
  moq: number;
  images: { url: string; alt: string }[];
  variants: { sku: string; attributes: Record<string, string>; inStock: boolean }[];
  inStock: boolean;
}

export type StoreSort = 'newest' | 'price_asc' | 'price_desc';
