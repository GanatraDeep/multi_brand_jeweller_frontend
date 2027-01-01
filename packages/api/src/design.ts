import type { OrderRequestSummary } from './privateStore';
/** Website design and pages of a brand, edited in the admin Storefront studio and rendered by the storefront. */

export const HEADING_FONTS = [
  'Fraunces',
  'Playfair Display',
  'Cormorant Garamond',
  'Marcellus',
  'Cinzel',
  'Jost',
] as const;
export const BODY_FONTS = ['Inter', 'Jost', 'DM Sans', 'Poppins', 'Lato'] as const;

export interface StoreLink {
  label: string;
  url: string;
  newTab?: boolean;
}
export interface StoreMenuItem extends StoreLink {
  children?: StoreLink[];
}
export type StoreSortKey = 'newest' | 'price_asc' | 'price_desc' | 'name_asc';

export interface StoreDesign {
  colors: { primary: string; accent: string; background: string; text: string };
  fonts: { heading: (typeof HEADING_FONTS)[number]; body: (typeof BODY_FONTS)[number] };
  logoUrl?: string;
  faviconUrl?: string;
  tagline?: string;
  corners: 'sharp' | 'soft' | 'round';
  buttons: 'solid' | 'outline' | 'pill';
  productCard: { imageRatio: '1/1' | '4/5' | '3/4'; showSecondImageOnHover: boolean; showCategory: boolean };
  announcement: { enabled: boolean; messages: string[]; background?: string; link?: string };
  header: { menu: StoreMenuItem[]; sticky: boolean; showSearch: boolean; logoAlign: 'left' | 'center' };
  footer: {
    about?: string;
    columns: { title: string; links: StoreLink[] }[];
    copyright?: string;
    showPaymentIcons: boolean;
  };
  social: { instagram?: string; facebook?: string; youtube?: string; pinterest?: string; whatsapp?: string };
  contact: { phone?: string; email?: string; address?: string; hours?: string };
  filters: {
    showCategory: boolean;
    showPrice: boolean;
    showInStock: boolean;
    attributes: string[];
    priceRanges: { label: string; min?: number; max?: number }[];
    sorts: StoreSortKey[];
    defaultSort: StoreSortKey;
    pageSize: number;
  };
  seo: { title?: string; description?: string; imageUrl?: string };
  tracking: { googleTagId?: string; metaPixelId?: string };
}

interface SectionBase {
  id: string;
  enabled?: boolean;
}
interface ButtonFields {
  buttonLabel?: string;
  buttonUrl?: string;
}
export interface HeroSlide extends ButtonFields {
  imageUrl?: string;
  mobileImageUrl?: string;
  eyebrow?: string;
  heading?: string;
  text?: string;
  align?: 'left' | 'center' | 'right';
  darken?: number;
}

export type StoreSection = SectionBase &
  (
    | { type: 'hero'; height?: 'small' | 'medium' | 'large'; autoplaySeconds?: number; slides: HeroSlide[] }
    | ({
        type: 'banner';
        imageUrl?: string;
        mobileImageUrl?: string;
        heading?: string;
        text?: string;
        background?: string;
        link?: string;
      } & ButtonFields)
    | { type: 'categories'; title?: string; slugs?: string[]; style?: 'tiles' | 'circles' }
    | {
        type: 'products';
        title?: string;
        source?: 'newest' | 'category' | 'skus' | 'price_low' | 'price_high';
        category?: string;
        skus?: string[];
        limit?: number;
        layout?: 'grid' | 'carousel';
        viewAllUrl?: string;
      }
    | { type: 'features'; title?: string; items: { title: string; text?: string }[] }
    | ({
        type: 'imageText';
        imageUrl?: string;
        imageSide?: 'left' | 'right';
        eyebrow?: string;
        heading?: string;
        body?: string;
      } & ButtonFields)
    | { type: 'text'; heading?: string; body?: string; align?: 'left' | 'center'; width?: 'narrow' | 'wide' }
    | { type: 'gallery'; title?: string; columns?: number; images: { url: string; link?: string; caption?: string }[] }
    | { type: 'testimonials'; title?: string; items: { quote: string; name: string; place?: string }[] }
    | { type: 'faq'; title?: string; items: { q: string; a: string }[] }
    | { type: 'contact'; title?: string; text?: string; showMap?: boolean; mapQuery?: string }
    | { type: 'posts'; title?: string; tag?: string; limit: number }
    | { type: 'offers'; title?: string; text?: string }
  );
export type StoreSectionType = StoreSection['type'];

export interface StorePageSeo {
  title?: string;
  description?: string;
  imageUrl?: string;
}

export interface StorePage {
  id: string;
  storefrontId: string;
  slug: string;
  title: string;
  sections: StoreSection[];
  seo: StorePageSeo;
  isPublished: boolean;
  updatedAt: string;
}

export type StorePageInput = Pick<StorePage, 'title' | 'slug' | 'sections' | 'seo' | 'isPublished'>;

export interface PublicStorePage {
  slug: string;
  title: string;
  seo: StorePageSeo;
  sections: StoreSection[];
}

/* ---------- Blog ---------- */

export interface BlogPost {
  id: string;
  storefrontId: string;
  slug: string;
  title: string;
  excerpt: string;
  coverUrl: string | null;
  body: string;
  tags: string[];
  author: string;
  productSkus: string[];
  seo: StorePageSeo;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A post in the admin list (without its body). */
export type BlogPostSummary = Omit<BlogPost, 'body'>;

export type BlogPostInput = Pick<
  BlogPost,
  'title' | 'slug' | 'excerpt' | 'coverUrl' | 'body' | 'tags' | 'author' | 'productSkus' | 'seo' | 'isPublished'
> & { publishedAt?: string | null };

/** A post card on the website. */
export type PublicPostCard = Pick<BlogPost, 'slug' | 'title' | 'excerpt' | 'coverUrl' | 'tags' | 'author'> & {
  publishedAt: string;
};

export interface PublicBlogList {
  items: PublicPostCard[];
  total: number;
  page: number;
  pageSize: number;
  tags: { name: string; count: number }[];
}

export interface PublicBlogPost extends PublicPostCard {
  body: string;
  productSkus: string[];
  seo: StorePageSeo;
  related: PublicPostCard[];
}

/* ---------- Offers and discounts ---------- */

export type DiscountKind = 'COUPON' | 'AUTOMATIC';
export type DiscountType = 'PERCENT' | 'FIXED' | 'FREE_SHIPPING';
export type DiscountScope = 'ALL' | 'CATEGORIES' | 'PRODUCTS';

export interface DiscountInput {
  name: string;
  kind: DiscountKind;
  code?: string | null;
  type: DiscountType;
  value: number;
  maxDiscount?: number | null;
  minOrder?: number | null;
  minQuantity?: number | null;
  scope: DiscountScope;
  categorySlugs: string[];
  productSkus: string[];
  startsAt?: string | null;
  endsAt?: string | null;
  usageLimit?: number | null;
  perCustomerLimit?: number | null;
  firstOrderOnly: boolean;
  combinesWithAutomatic: boolean;
  showOnSite: boolean;
  isActive: boolean;
}

export interface Discount extends DiscountInput {
  id: string;
  storefrontId: string;
  code: string | null;
  usedCount: number;
  /** e.g. "20% off on orders above ₹1,499" */
  summary: string;
  status: 'active' | 'scheduled' | 'ended' | 'paused' | 'used_up';
  createdAt: string;
  updatedAt: string;
}

/** A running offer as the website shows it. */
export interface StoreOffer {
  id: string;
  name: string;
  kind: DiscountKind;
  code: string | null;
  type: DiscountType;
  value: number;
  minOrder: number | null;
  scope: DiscountScope;
  categorySlugs: string[];
  productSkus: string[];
  endsAt: string | null;
  firstOrderOnly: boolean;
  summary: string;
}

export interface CartQuoteLine {
  sku: string;
  productSku: string;
  name: string;
  attributes: Record<string, string>;
  imageUrl: string | null;
  category: string | null;
  unitPrice: number;
  compareAtPrice: number | null;
  quantity: number;
  moq: number;
  inStock: boolean;
  available: number | null;
  lineTotal: number;
  discount: number;
}

export interface CartQuote {
  lines: CartQuoteLine[];
  missing: string[];
  subtotal: number;
  applied: {
    id: string;
    name: string;
    kind: DiscountKind;
    code: string | null;
    amount: number;
    freeShipping: boolean;
  }[];
  discountTotal: number;
  shipping: number;
  /** Extra charge for cash on delivery, when chosen. */
  codFee: number;
  total: number;
  /** Partial COD: paid now, and collected on delivery. */
  advance: number;
  codBalance: number;
  coupon: { code: string; status: 'applied' | 'invalid' | 'not_eligible' | 'not_better'; message: string } | null;
  hints: string[];
}

/* ---------- Checkout and payments ---------- */

export type PayMethod = 'RAZORPAY' | 'UPI' | 'BANK' | 'COD';

export type CodAdvanceType = 'NONE' | 'PERCENT' | 'FIXED';

export interface PublicCheckout {
  enabled: boolean;
  methods: PayMethod[];
  minOrder: number | null;
  shipping: { flatFee: number; freeAbove: number | null; note: string };
  cod: {
    fee: number;
    maxOrder: number | null;
    advanceType: CodAdvanceType;
    advanceValue: number;
    /** Ways to pay the advance; empty when none is asked. */
    advanceMethods: PayMethod[];
  };
}

/** The studio's Checkout & payments settings. Secrets are write-only. */
export interface CheckoutSettings {
  enabled: boolean;
  minOrder: number | null;
  shipping: { flatFee: number; freeAbove: number | null; note: string };
  cod: {
    enabled: boolean;
    fee: number;
    maxOrder: number | null;
    /** Partial COD: the part paid online before dispatch. */
    advanceType: CodAdvanceType;
    advanceValue: number;
  };
  upi: { enabled: boolean; vpa: string; payeeName: string };
  bank: { enabled: boolean; details: string };
  razorpay: { enabled: boolean; keyId: string; keySecretSet: boolean; webhookSecretSet: boolean };
  orderNote: string;
  /** Shoppers cancel their own order from the order page until it reaches `until`. */
  selfCancel: { enabled: boolean; until: 'CREATED' | 'PROCESSING' | 'VERIFIED'; paid: boolean };
}

export type CheckoutSettingsInput = Omit<CheckoutSettings, 'razorpay'> & {
  razorpay: { enabled: boolean; keyId: string; keySecret?: string | null; webhookSecret?: string | null };
};

export interface CheckoutAddress {
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
}

export interface CheckoutInput {
  items: { sku: string; quantity: number }[];
  code?: string | null;
  paymentMethod: PayMethod;
  /** Partial COD: how the advance is paid. */
  advanceMethod?: PayMethod;
  contact: { name: string; email: string; phone: string };
  address: CheckoutAddress;
  note?: string;
  /** The saved cart this order comes from. */
  cartToken?: string;
}

export interface StoreOrder {
  number: string;
  token: string;
  placedAt: string;
  status: 'CREATED' | 'PROCESSING' | 'VERIFIED' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED';
  paymentStatus: 'PAID' | 'PARTIAL' | 'PENDING' | 'ON_HOLD';
  paymentMethod: PayMethod | null;
  items: { sku: string; name: string; quantity: number; unitPrice: number; discount: number; lineTotal: number }[];
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  total: number;
  amountPaid: number;
  due: number;
  /** To pay online now: all that is due, or what is left of the advance on a COD order. */
  payNow: number;
  advance: number;
  courier: string | null;
  trackingNumber: string | null;
  discountCodes: string[];
  shippingAddress: (CheckoutAddress & { name?: string; phone?: string }) | null;
  contact: { name: string; email: string | null; phone: string | null } | null;
  timeline: { status: string; at: string }[];
  pay: {
    upi: { vpa: string; payeeName: string; link: string | null } | null;
    bank: string | null;
    razorpay: { keyId: string | null; orderId: string | null } | null;
  };
  orderNote: string;
  shippingNote: string;
  /** The shopper may still cancel this order themselves. */
  canCancel?: boolean;
  cancelReason?: string | null;
}

export interface PlacedOrder {
  order: StoreOrder;
  razorpay: {
    keyId: string;
    orderId: string;
    amount: number;
    currency: string;
    name: string;
    prefill: { name: string; email: string; contact: string };
  } | null;
}

export interface StoreCustomer {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
}

export interface StoreAccount {
  customer: StoreCustomer;
  /** Order requests to a private brand that have not become orders. */
  requests: OrderRequestSummary[];
  orders: {
    number: string;
    token: string | null;
    placedAt: string;
    status: StoreOrder['status'];
    paymentStatus: StoreOrder['paymentStatus'];
    total: number;
    items: string[];
  }[];
}
