import type { PayProfile } from './payroll';
import type { PublicCheckout, StoreDesign, StoreSortKey } from './design';
// Response shapes of the central API (multi_brand_jeweller_backend).
// Decimal columns arrive as strings (e.g. "180.5"); use toNumber() before arithmetic.

export type Decimal = string;
export type BusinessModel = 'B2B_WHOLESALE' | 'B2B_SEMI_WHOLESALE' | 'D2C';
export type PriceDisplay = 'ACTUAL_AND_DISCOUNTED' | 'DISCOUNTED_ONLY' | 'ACTUAL_ONLY';
export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
export type PaymentMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CARD' | 'CREDIT' | 'OTHER' | 'NOTE';
export type PaymentStatus = 'PAID' | 'PARTIAL' | 'PENDING' | 'ON_HOLD';
export type SaleSource = 'ERP' | 'WEBSITE' | 'DESKTOP_APP' | 'PHONE' | 'MANUAL' | 'VIDEO_CALL' | 'OFFLINE';
/** Sources as people pick and compare them; older ERP and MANUAL orders count as OFFLINE. */
export type SourceGroup = 'DESKTOP_APP' | 'WEBSITE' | 'VIDEO_CALL' | 'PHONE' | 'OFFLINE';
export type SaleStatus =
  'CREATED' | 'PROCESSING' | 'VERIFIED' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED';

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
  phone?: string | null;
  avatarUrl?: string | null;
  memberships: { companyId: string; isCompanyAdmin: boolean; permissions: string[] }[];
  companies: { id: string; name: string; slug: string }[];
  preferences: Preferences;
  /** Set when it is time to renew the sign-in: use this token from now on. */
  accessToken?: string;
}

/** One row of the sidebar layout: a heading, a sub-heading, or a link (sub = inside the sub-heading above). */
export type SidebarRow =
  | { t: 'h'; id: string; title: string }
  | { t: 's'; id: string; title: string }
  | { t: 'l'; key: string; label?: string; sub?: boolean };

export interface SidebarLayout {
  rows: SidebarRow[];
  hidden: string[];
}

/** Dashboard cards and panels a person chose to see, in order. */
export interface DashboardLayout {
  cards: string[];
  panels: string[];
  /** Period the dashboard opens with. */
  days?: number;
}

export interface Preferences {
  dashboard?: DashboardLayout;
  sidebar?: SidebarLayout;
  views?: Record<string, ListView>;
}

export interface Company {
  id: string;
  name: string;
  slug: string;
  legalName: string | null;
  gstin: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  state: string | null;
  invoicePrefix: string;
  /** GST % included in selling prices; 0 = bill of supply. */
  gstRate: Decimal;
  hsnCode: string;
  bankDetails: string | null;
  invoiceTerms: string | null;
  /** Email each new invoice to the customer straight away. */
  invoiceAutoEmail?: boolean;
  taxConfig: Partial<TaxConfig>;
  storefronts: { id: string; name: string; slug: string }[];
}

export interface TaxConfig {
  /** GST: CGST + SGST or IGST. CUSTOM: components such as VAT. NONE: no tax. */
  scheme: 'GST' | 'CUSTOM' | 'NONE';
  registrationLabel?: string;
  documentTitle?: string;
  components: { name: string; rate: number }[];
}

export type InvoiceLayout = 'CLASSIC' | 'MODERN' | 'MINIMAL' | 'THERMAL';

export interface InvoiceTemplateSettings {
  paper: 'A4' | 'A5' | 'THERMAL_80';
  accentColor: string;
  font: 'serif' | 'sans';
  logo: 'brand' | 'custom' | 'none';
  logoUrl?: string | null;
  title?: string | null;
  headerNote?: string | null;
  footerNote?: string | null;
  signatureLabel: string;
  showSku: boolean;
  showHsn: boolean;
  showTaxColumns: boolean;
  showDiscount: boolean;
  showAmountInWords: boolean;
  showBankDetails: boolean;
  showPaymentSummary: boolean;
  showCustomerContact: boolean;
  showSignature: boolean;
  showTerms: boolean;
  /** A4 and A5: SKUs on each page. */
  itemsPerPage: number;
  /** Fixed rules such as "No return", printed at the foot of the page. */
  rules: InvoiceRule[];
  rulesOn: 'every' | 'last';
}

export interface InvoiceRule {
  title: string;
  text: string;
  show: boolean;
}

export interface InvoiceTemplate {
  id: string;
  name: string;
  layout: InvoiceLayout;
  settings: InvoiceTemplateSettings;
  isDefault: boolean;
  storefronts: { id: string; name: string }[];
}

export type CompanyBillingInput = { taxConfig?: TaxConfig } & Partial<
  Pick<
    Company,
    | 'legalName'
    | 'gstin'
    | 'email'
    | 'phone'
    | 'address'
    | 'state'
    | 'invoicePrefix'
    | 'hsnCode'
    | 'bankDetails'
    | 'invoiceTerms'
    | 'invoiceAutoEmail'
  >
> & { gstRate?: number };

export interface InvoiceParty {
  name: string;
  phone?: string | null;
  email?: string | null;
  gstin?: string | null;
  address?: string | null;
}

export interface InvoiceSeller extends InvoiceParty {
  brand: string;
  /** GSTIN, VAT No… (older invoices: undefined = GSTIN). */
  registrationLabel?: string;
  taxScheme?: TaxConfig['scheme'];
  state: string | null;
  hsnCode: string;
  bankDetails: string | null;
  terms: string | null;
}

export type InvoiceStatus = 'PAID' | 'PARTIAL' | 'PENDING' | 'ON_HOLD';

export interface Invoice {
  id: string;
  companyId: string;
  number: string;
  invoiceDate: string;
  seller: InvoiceSeller;
  billTo: InvoiceParty;
  placeOfSupply: string | null;
  interState: boolean;
  taxRate: Decimal;
  taxableValue: Decimal;
  cgst: Decimal;
  sgst: Decimal;
  igst: Decimal;
  taxes: { name: string; rate: number; amount: number }[];
  title: string;
  total: Decimal;
  onHold: boolean;
  notes: string | null;
  status: InvoiceStatus;
  amountDue: number;
  company: { id: string; name: string };
  sale: {
    id: string;
    number: string;
    total: Decimal;
    amountPaid: Decimal;
    paymentStatus: PaymentStatus;
    status: SaleStatus;
  };
}

export interface InvoiceDetail extends Invoice {
  createdBy: { name: string };
  brand: { name: string; logoUrl: string | null; color: string | null } | null;
  template: Pick<InvoiceTemplate, 'id' | 'name' | 'layout' | 'settings'> | null;
  sale: Invoice['sale'] & {
    saleDate: string;
    subtotal: Decimal;
    discountTotal: Decimal;
    shippingTotal: Decimal;
    isCod: boolean;
    orderDiscountAmount: Decimal;
    paymentMethod: PaymentMethod | null;
    storefront: { name: string } | null;
    items: {
      id: string;
      sku: string;
      productName: string;
      quantity: number;
      unitPrice: Decimal;
      discount: Decimal;
      lineTotal: Decimal;
    }[];
    payments: { id: string; amount: Decimal; method: PaymentMethod; paidAt: string; reference: string | null }[];
  };
}

export type AttendanceStatus =
  'PRESENT' | 'ABSENT' | 'HALF_DAY' | 'PAID_LEAVE' | 'UNPAID_LEAVE' | 'HOLIDAY' | 'WEEK_OFF';

export interface Employee {
  id: string;
  code: string;
  name: string;
  companyId: string;
  userId: string | null;
  department: string | null;
  designation: string | null;
  managerId: string | null;
  phone: string | null;
  email: string | null;
  joinedOn: string | null;
  monthlySalary: Decimal;
  allowances: Decimal;
  deductions: Decimal;
  bankDetails: string | null;
  payProfile: Partial<PayProfile>;
  status: 'ACTIVE' | 'INACTIVE';
  company: { id: string; name: string };
  user: { id: string; name: string; email: string } | null;
  manager: { id: string; name: string } | null;
}

export interface EmployeeInput {
  companyId: string;
  code?: string;
  name: string;
  userId?: string | null;
  department?: string | null;
  designation?: string | null;
  managerId?: string | null;
  phone?: string | null;
  email?: string | null;
  joinedOn?: string | null;
  monthlySalary?: number;
  allowances?: number;
  deductions?: number;
  bankDetails?: string | null;
  payProfile?: Partial<PayProfile>;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface AttendanceDay {
  status: AttendanceStatus;
  inTime: string | null;
  outTime: string | null;
  note: string | null;
  /** From the punches, or the in and out times less the break; null without both times. */
  workedMinutes: number | null;
  /** Overtime approved by hand; null means it is worked out from the hours. */
  overtimeMinutes: number | null;
}

export interface AttendanceRegister {
  month: string;
  days: string[];
  employees: {
    id: string;
    code: string;
    name: string;
    department: string | null;
    designation: string | null;
    status: 'ACTIVE' | 'INACTIVE';
    company: { id: string; name: string };
    records: Record<string, AttendanceDay>;
    summary: Record<AttendanceStatus, number> & {
      marked: number;
      unmarked: number;
      payableDays: number;
      late: number;
      workedMinutes: number;
      overtimeMinutes: number;
      /** Left out on your own view. */
      monthlySalary?: number;
      earned?: number;
      allowances?: number;
      deductions?: number;
      estimatedPay?: number;
    };
  }[];
}

export interface AttendanceEntry {
  employeeId: string;
  date: string;
  status: AttendanceStatus | null;
  inTime?: string | null;
  outTime?: string | null;
  note?: string | null;
  /** Null goes back to working it out; leave out to keep what is there. */
  overtimeMinutes?: number | null;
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
  /** Only approved customers see its products. */
  isPrivate: boolean;
  /** Invoice design for this brand; null = the default template. */
  invoiceTemplateId?: string | null;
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
  imageUrl: string | null;
  isActive: boolean;
  /** New products get a SKU and stock per variation (true) or one SKU with the variations as options (false). */
  stockByVariant: boolean;
  attributes: { id: string; name: string; values: string[]; sortOrder: number }[];
  _count?: { products: number };
}

export interface CategoryInput {
  name: string;
  slug: string;
  skuPrefix: string;
  skuPadding?: number;
  isActive?: boolean;
  imageUrl?: string | null;
  stockByVariant?: boolean;
  attributes?: { name: string; values?: string[]; sortOrder?: number }[];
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
  /** Grams per piece. */
  weightGrams: Decimal | null;
  /** Off for made-to-order items: orders never check or reduce stock. */
  trackStock: boolean;
  /** Variation choices when stock is kept for the product as a whole. */
  options: Record<string, string[]>;
  createdAt: string;
  updatedAt: string;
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
  /** Grams per piece; null clears it. */
  weightGrams?: number | null;
  images?: { url: string; alt?: string }[];
  variants?: Record<string, string>[];
  /** Default: the category's setting. */
  stockByVariant?: boolean;
  trackStock?: boolean;
  listings?: ListingInput[];
  /** Stock already on hand: one number per variant in `variants` order, or one number for a single SKU. */
  openingStock?: number[];
}

export type ProductBulkAction = 'delete' | 'archive' | 'activate' | 'draft' | 'trackStock' | 'untrackStock';

export interface CategoryImportPreview {
  columnsMissing: string[];
  total: number;
  valid: number;
  rows: {
    row: number;
    name?: string;
    skuPrefix?: string;
    slug: string;
    stockByVariant: boolean;
    attributes: { name: string; values: string[] }[];
    image?: string;
    action: 'create' | 'update';
    errors: string[];
    warnings: string[];
  }[];
}

export interface ApprovalRule {
  id?: string;
  action: string;
  appliesTo: 'ALL_STAFF' | 'ROLES' | 'USERS';
  roleIds: string[];
  userIds: string[];
  isActive: boolean;
}

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'FAILED';

export interface ApprovalRequest {
  id: string;
  action: string;
  targetId: string | null;
  summary: string;
  payload: unknown;
  status: ApprovalStatus;
  requestedBy: { id: string; name: string };
  decidedBy: { id: string; name: string } | null;
  decidedAt: string | null;
  decisionNote: string | null;
  error: string | null;
  createdAt: string;
}

export interface ListView {
  layout?: 'grid' | 'list';
  imageSize?: 'none' | 'sm' | 'md' | 'lg';
  columns?: string[];
  pageSize?: number;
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

export type StockMovementType = 'PURCHASE' | 'SALE' | 'SALE_CANCELLED' | 'RETURN' | 'ADJUSTMENT';

export interface StockMovement {
  id: string;
  type: StockMovementType;
  /** Positive = in, negative = out. */
  quantity: number;
  unitCost: Decimal | null;
  note: string | null;
  createdAt: string;
  variant: { sku: string };
  createdBy: { name: string } | null;
}

export interface StockList extends Paged<StockRow> {
  summary: { totalPieces: number; totalValue: number };
}

export interface VendorInput {
  name: string;
  gstin?: string;
  phone?: string;
  address?: string;
}

/** A vendor saved from an earlier bill. */
export interface Vendor {
  id: string;
  name: string;
  gstin: string | null;
  phone: string | null;
  address: string | null;
}

export interface PurchaseLineInput {
  sku: string;
  quantity: number;
  unitCost: number;
  weightGrams?: number;
  /** Sale price on the base brand, kept on the bill. */
  salePrice?: number;
  /** New sale prices for the product; brands left out keep theirs. */
  prices?: { storefrontId: string; price: number }[];
}

export interface PurchaseInput {
  /** The company whose books the bill belongs in. Omit for a central purchase (shared stock). */
  companyId?: string;
  supplierId?: string;
  /** A vendor with the same GST no. or name is reused and its details updated. */
  supplier?: VendorInput;
  purchaseDate?: string;
  /** Existing SKUs, or new designs that are created with the purchase. */
  items: (PurchaseLineInput | NewProductLine)[];
  amountPaid?: number;
  paymentMethod?: PaymentMethod;
  notes?: string;
  /** The vendor's own bill number. */
  billNumber?: string;
  /** `companyId`: whose GST number is on the bill; needed on a central purchase. */
  gst?: { mode: 'NONE' | 'INCLUDED' | 'ADDED'; rate: number; interState: boolean; companyId?: string };
}

/** A design bought for the first time. `quantities` follows `newProduct.variants` (one number for a single SKU). */
export interface NewProductLine {
  newProduct: Omit<ProductInput, 'costPrice' | 'openingStock'>;
  unitCost: number;
  salePrice?: number;
  quantities: number[];
}

export interface Purchase {
  id: string;
  /** Null for a central purchase. */
  companyId: string | null;
  company: { id: string; name: string } | null;
  number: string;
  purchaseDate: string;
  total: Decimal;
  amountPaid: Decimal;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
  supplier: { name: string } | null;
  createdBy: { name: string };
  notes: string | null;
  billNumber: string | null;
  gstMode: 'NONE' | 'INCLUDED' | 'ADDED';
  gstRate: Decimal;
  gstInterState: boolean;
  gstAmount: Decimal;
  _count?: { items: number };
}

export interface PurchaseDetail extends Omit<Purchase, 'supplier'> {
  gstCompany: { id: string; name: string } | null;
  supplier: Vendor | null;
  /** Products whose new sale prices wait for the owner's approval (only right after saving). */
  pricesSentForApproval?: number;
  payments: { id: string; amount: Decimal; method: PaymentMethod; paidAt: string; reference: string | null }[];
  items: {
    id: string;
    quantity: number;
    unitCost: Decimal;
    lineTotal: Decimal;
    salePrice: Decimal | null;
    weightGrams: Decimal | null;
    variant: { sku: string; product: { name: string } };
  }[];
}

export interface SaleInput {
  /** Needed when no single company is selected ("All brands"). */
  companyId?: string;
  source?: SaleSource;
  storefrontId?: string;
  customerId?: string;
  customer?: { name: string; phone?: string; email?: string };
  saleDate?: string;
  items: { sku: string; quantity: number; unitPrice?: number; discount?: number; discountPercent?: number }[];
  orderDiscount?: OrderDiscountInput;
  /** A coupon of the chosen brand. */
  couponCode?: string;
  /** Also apply the brand's running automatic offers. */
  applyOffers?: boolean;
  shippingAddress?: DeliveryAddress;
  shippingCharge?: number;
  isCod?: boolean;
  /** The part of a COD order agreed to be paid before dispatch. */
  advanceAmount?: number;
  amountPaid?: number;
  paymentMethod?: PaymentMethod;
  salesPersonId?: string;
  notes?: string;
}

export interface OrderDiscountInput {
  type: 'PERCENT' | 'FIXED';
  value: number;
  reason?: string;
}

export interface DeliveryAddress {
  name?: string;
  phone?: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
}

export type SaleQuoteInput = Pick<
  SaleInput,
  | 'companyId'
  | 'storefrontId'
  | 'customerId'
  | 'items'
  | 'orderDiscount'
  | 'couponCode'
  | 'applyOffers'
  | 'shippingCharge'
> & { customerPhone?: string };

/** An order priced by the server without saving it. */
export interface SaleQuote {
  subtotal: number;
  lineDiscount: number;
  applied: { id: string; name: string; code: string | null; amount: number; freeShipping: boolean }[];
  coupon: { code: string; status: 'applied' | 'invalid' | 'not_eligible' | 'not_better'; message: string } | null;
  orderDiscount: number;
  discountTotal: number;
  shipping: number;
  total: number;
  lines: {
    sku: string;
    name?: string;
    attributes: Record<string, string>;
    imageUrl: string | null;
    /** Null when stock is not tracked. */
    stock: number | null;
    listPrice: number | null;
    quantity: number;
    unitPrice: number | null;
    discount: number;
    lineTotal: number;
    issue: string | null;
  }[];
}

export interface SaleUpdateInput {
  source?: SourceGroup;
  shippingAddress?: DeliveryAddress;
  courier?: string | null;
  trackingNumber?: string | null;
  packageCount?: number;
  packageWeight?: number | null;
}

export interface SaleSums {
  orders: number;
  pieces: number;
  total: number;
  collected: number;
}

export interface SaleSummary {
  from: string;
  to: string;
  totals: SaleSums;
  /** Best seller first. */
  sources: ({ source: SourceGroup } & SaleSums)[];
  brands: ({ storefrontId: string | null; name: string; bySource: Record<SourceGroup, SaleSums> } & SaleSums)[];
}

export interface Sale {
  id: string;
  companyId: string;
  company: { id: string; name: string };
  number: string;
  source: SaleSource;
  status: SaleStatus;
  saleDate: string;
  total: Decimal;
  amountPaid: Decimal;
  paymentStatus: PaymentStatus;
  customer: { name: string; phone?: string | null } | null;
  storefront: { id: string; name: string; theme?: StorefrontTheme } | null;
  salesPerson: { name: string } | null;
  subtotal: Decimal;
  discountTotal: Decimal;
  paymentMethod: PaymentMethod | null;
  notes: string | null;
  /** Website orders: delivery (and COD) charge, address and codes used. */
  shippingTotal?: Decimal;
  shippingAddress?: DeliveryAddress | null;
  discountCodes?: string[];
  paymentProvider?: string | null;
  /** Set on orders placed on a website. */
  accessToken?: string | null;
  isCod: boolean;
  advanceAmount: Decimal;
  orderDiscountType: 'PERCENT' | 'FIXED' | null;
  orderDiscountValue: Decimal | null;
  orderDiscountAmount: Decimal;
  orderDiscountReason: string | null;
  courier: string | null;
  trackingNumber: string | null;
  packageCount: number;
  packageWeight: Decimal | null;
  stickerPrintedAt: string | null;
  _count?: { items: number };
}

export interface SaleDetail extends Sale {
  customer: { name: string; phone: string | null; email: string | null; address: string | null } | null;
  items: {
    id: string;
    sku: string;
    productName: string;
    quantity: number;
    unitPrice: Decimal;
    discount: Decimal;
    lineTotal: Decimal;
  }[];
  payments: { id: string; amount: Decimal; method: PaymentMethod; paidAt: string; reference: string | null }[];
  /** user is null for steps taken on the website, e.g. an order placed by a customer. */
  events: { id: string; status: SaleStatus; note: string | null; createdAt: string; user: { name: string } | null }[];
  createdBy: { name: string } | null;
  invoice: { id: string; number: string } | null;
  /** The affiliate who brought the order in. */
  referral: {
    via: 'LINK' | 'COUPON';
    net: Decimal;
    status: 'PENDING' | 'APPROVED' | 'REVERSED';
    affiliate: { id: string; name: string; code: string; storefrontId: string };
  } | null;
  /** Offers used on the order. */
  redemptions: {
    id: string;
    amount: Decimal;
    discount: { name: string; code: string | null; type: 'PERCENT' | 'FIXED' | 'FREE_SHIPPING' };
  }[];
}

export interface Dashboard {
  days: number;
  sales: { total: number; orders: number; collected: number };
  purchases: { total: number; count: number };
  /** The same number of days just before, for comparison. */
  previous: { sales: number; orders: number; collected: number; purchases: number };
  receivable: number;
  payable: number;
  salesByDay: { date: string; total: number; orders: number; purchases: number }[];
  salesByStorefront: { storefrontId: string | null; name: string; total: number; orders: number }[];
  topProducts: { sku: string; name: string; quantity: number; revenue: number }[];
  stock: { pieces: number; value: number; outOfStock: number };
  lowStock: { sku: string; name: string; quantity: number; imageUrl: string | null }[];
}

export interface StaffUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  isSuperAdmin: boolean;
  isActive: boolean;
  memberships: {
    companyId: string;
    isCompanyAdmin: boolean;
    roleId: string | null;
    /** Extra permissions on top of the role's. */
    permissions: string[];
    role: { id: string; name: string } | null;
  }[];
}

export interface MembershipInput {
  companyId: string;
  isCompanyAdmin: boolean;
  roleId?: string | null;
  permissions: string[];
}

export interface Role {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
  _count: { memberships: number };
}

export interface RoleInput {
  name: string;
  description?: string | null;
  permissions: string[];
}

export interface ProductImportRow {
  row: number;
  name?: string;
  category?: string;
  status: string;
  costPrice: number;
  variants: string[];
  images: string[];
  prices: { storefront: string; price: number; discountPercent: number }[];
  errors: string[];
  warnings: string[];
  /** A product with this name already exists in this category. */
  exists?: boolean;
}

export interface ProductImportPreview {
  columnsMissing: string[];
  unknownPriceColumns: string[];
  storefrontColumns: string[];
  total: number;
  valid: number;
  /** Ready rows whose product already exists. */
  existing: number;
  rows: ProductImportRow[];
}

export interface ProductImportResult {
  created: { row: number; id: string; sku: string; name: string; warnings: string[] }[];
  failed: { row: number; name?: string; error: string }[];
  skipped: number;
  existing: number;
  sentForApproval?: number;
  columnsMissing: string[];
}

export interface ProductUpdateRow {
  row: number;
  sku?: string;
  productId?: string;
  name?: string;
  /** What this row changes, e.g. "Yamiluxe: price ₹799 → ₹899". Empty means nothing changes. */
  changes: string[];
  errors: string[];
  warnings: string[];
}

export interface ProductUpdatePreview {
  columnsMissing: string[];
  storefrontColumns: string[];
  total: number;
  changed: number;
  unchanged: number;
  invalid: number;
  rows: ProductUpdateRow[];
}

export interface ProductUpdateResult {
  updated: { row: number; id: string; sku: string; name: string; changes: number; warnings: string[] }[];
  failed: { row: number; sku?: string; error: string }[];
  unchanged: number;
  skipped: number;
  sentForApproval?: number;
  columnsMissing: string[];
}

export interface PriceRulesOptions {
  categoryId?: string;
  /** Also list products on brands that have a rule but don't sell them yet. */
  addToBrands: boolean;
  /** Replace purchase prices too; empty ones are always filled in. */
  changeCost: boolean;
}

/** A product import or bulk update running on the server; poll it until status is no longer running. */
export interface ImportJob {
  id: string;
  kind: 'create' | 'update';
  filename?: string;
  status: 'running' | 'done' | 'failed';
  total: number;
  processed: number;
  createdCount: number;
  failedCount: number;
  imagesDone: number;
  imagesTotal: number;
  startedAt: string;
  finishedAt?: string;
  error?: string;
  result?: ProductImportResult | ProductUpdateResult;
}

export interface PurchaseLinePreview {
  row: number;
  sku?: string;
  name?: string;
  quantity?: number;
  unitCost?: number;
  /** The unit cost came from the price rule, not the sheet. */
  costCalculated?: boolean;
  weightGrams?: number;
  salePrice?: number;
  /** Other brands' prices typed in the sheet, used instead of the calculated ones. */
  prices?: { storefrontId: string; price: number }[];
  /** Index into `vendors`; missing when the sheet names none. */
  vendor?: number;
  newProduct?: { name: string; categoryId: string; categoryName: string; attributes: Record<string, string> };
  errors: string[];
  warnings: string[];
}

export interface PurchaseLinesPreview {
  columnsMissing: string[];
  vendors: VendorInput[];
  total: number;
  valid: number;
  lines: PurchaseLinePreview[];
}

// ── Public storefront API ──

export interface StoreConfig {
  id: string;
  name: string;
  slug: string;
  businessModel: BusinessModel;
  priceDisplay: PriceDisplay;
  defaultMoq: number;
  /** The full website design, with defaults filled in. */
  theme: StoreDesign;
  settings: Record<string, unknown>;
  /** Whether the website takes orders, how customers can pay and what delivery costs. */
  checkout: PublicCheckout;
  /** Null when the brand has no affiliate program; `open` when anyone can apply on the website. */
  affiliates: { open: boolean } | null;
  /** `open` is false when the brand is private and this visitor may not see its products. */
  access: { private: boolean; open: boolean };
}

export interface StoreCategory {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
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

export type StoreSort = StoreSortKey;

// ── Barcode labels ──

export type LabelFieldKey = 'barcode' | 'name' | 'sku' | 'variant' | 'price' | 'mrp' | 'category' | 'brand' | 'text';

export interface LabelField {
  key: LabelFieldKey;
  show: boolean;
  /** Text size in points; for the barcode, bar height in millimetres. */
  size: number;
  bold: boolean;
  /** Fixed text for `text`; a prefix for other fields (e.g. "MRP"). */
  text?: string;
  /** Barcode only: print the code under the bars. */
  showCode?: boolean;
}

export interface LabelConfig {
  widthMm: number;
  heightMm: number;
  /** roll = one label per page (thermal printers); a4 = a grid on A4 sheets. */
  sheet: 'roll' | 'a4';
  columns: number;
  paddingMm: number;
  align: 'left' | 'center';
  /** Which brand's price `price` prints; null leaves it empty. */
  priceStorefrontId: string | null;
  fields: LabelField[];
}

export interface LabelTemplate {
  id: string;
  name: string;
  config: LabelConfig;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

// ── Shipping stickers ──

export type StickerBlockKey =
  'brand' | 'to' | 'from' | 'payment' | 'order' | 'barcode' | 'courier' | 'items' | 'parcel' | 'text';

export interface StickerBlock {
  id: string;
  key: StickerBlockKey;
  show: boolean;
  /** Text size in points; for the barcode, bar height in millimetres. */
  size: number;
  bold: boolean;
  align: 'left' | 'center' | 'right';
  /** Two half-width blocks in a row sit side by side. */
  half: boolean;
  frame: 'none' | 'line' | 'box' | 'solid';
  title: string;
  text: string;
}

export interface StickerConfig {
  widthMm: number;
  heightMm: number;
  /** roll = one sticker per page; a4 = a grid on A4 sheets. */
  sheet: 'roll' | 'a4';
  columns: number;
  paddingMm: number;
  border: boolean;
  font: 'sans' | 'serif' | 'mono';
  barcodeOf: 'tracking' | 'order';
  blocks: StickerBlock[];
}

export interface StickerTemplate {
  id: string;
  name: string;
  config: StickerConfig;
  /** Brands that print with this design; the default covers the rest. */
  storefrontIds: string[];
  isDefault: boolean;
}

/** Everything a shipping sticker prints, taken from the order. */
export interface Sticker {
  id: string;
  companyId: string;
  number: string;
  date: string;
  status: SaleStatus;
  storefrontId: string | null;
  brand: { name: string; logoUrl: string | null };
  to: {
    name: string;
    phone: string | null;
    line1: string;
    line2: string | null;
    landmark: string | null;
    city: string;
    state: string;
    pincode: string;
  };
  from: { name: string; address: string | null; state: string | null; phone: string | null; gstin: string | null };
  isCod: boolean;
  total: number;
  due: number;
  /** What the courier collects at the door. */
  collect: number;
  courier: string | null;
  trackingNumber: string | null;
  packageCount: number;
  packageWeight: number | null;
  /** The first few SKUs; `skus` and `pieces` cover them all. */
  items: { sku: string; name: string; quantity: number }[];
  skus: number;
  pieces: number;
  printedAt: string | null;
}

// ── Media, payments, customers ──

export interface StoredImage {
  url: string;
  width: number;
  height: number;
  bytes: number;
  originalBytes: number;
}

export interface PaymentInput {
  amount: number;
  method: Exclude<PaymentMethod, 'CREDIT' | 'NOTE'>;
  reference?: string;
  notes?: string;
}

export interface CustomerRow {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  type: 'D2C' | 'B2B';
  company: { id: string; name: string };
  orders: number;
  spent: number;
  due: number;
  lastOrderAt: string | null;
}

export interface CustomerList extends Paged<CustomerRow> {
  summary: { customers: number; due: number };
}

export interface CustomerDetail {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  address: string | null;
  company: { id: string; name: string };
  sales: {
    id: string;
    number: string;
    saleDate: string;
    status: SaleStatus;
    total: Decimal;
    amountPaid: Decimal;
    paymentStatus: PaymentStatus;
    storefront: { name: string } | null;
  }[];
}

// ── Reports ──

export type MethodTotals = Record<'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CARD' | 'OTHER', number>;

export interface DailyReport {
  date: string;
  inventory: {
    pieces: number;
    value: number;
    outOfStock: { sku: string; name: string; category: string; imageUrl: string | null }[];
  };
  sales: {
    total: number;
    orders: number;
    paidAtSale: number;
    credit: number;
    received: MethodTotals;
    receivedTotal: number;
  };
  purchases: { total: number; bills: number; credit: number; paid: MethodTotals; paidTotal: number };
  outstanding: {
    receivableThisYear: number;
    receivableTillDate: number;
    payableThisYear: number;
    payableTillDate: number;
  };
  cashBank: {
    cashIn: number;
    cashOut: number;
    cashNet: number;
    onlineIn: number;
    onlineOut: number;
    onlineNet: number;
  };
  companies: { id: string; name: string; sales: number; orders: number; collected: number; receivable: number }[];
}

export interface StockReport {
  from: string;
  to: string;
  items: {
    sku: string;
    name: string;
    category: string;
    imageUrl: string | null;
    opening: number;
    inward: number;
    outward: number;
    closing: number;
    closingValue: number;
    status: 'IN' | 'LOW' | 'OUT';
  }[];
  totals: { opening: number; inward: number; outward: number; closing: number; closingValue: number };
}

export interface NonMovingReport {
  from: string;
  to: string;
  items: {
    sku: string;
    name: string;
    category: string;
    imageUrl: string | null;
    quantity: number;
    value: number;
    lastSold: string | null;
    addedAt: string;
  }[];
  totals: { skus: number; pieces: number; value: number };
}

export interface CategoryReport {
  from: string;
  to: string;
  items: {
    id: string;
    name: string;
    skuPrefix: string;
    imageUrl: string | null;
    salesQty: number;
    salesValue: number;
    orders: number;
    purchaseQty: number;
    purchaseValue: number;
    topSkus: { sku: string; name: string; quantity: number; revenue: number }[];
  }[];
  totals: { salesQty: number; salesValue: number; purchaseQty: number; purchaseValue: number };
}

export interface SkuReport {
  from: string;
  to: string;
  product: { id: string; sku: string; name: string; imageUrl: string | null };
  skus: string[];
  inStock: number;
  timesSold: number;
  pieces: number;
  revenue: number;
  byStorefront: { name: string; quantity: number; revenue: number; orders: number }[];
  byDay: { date: string; quantity: number }[];
  orders: {
    id: string;
    number: string;
    saleDate: string;
    company: string;
    storefront: string | null;
    sku: string;
    quantity: number;
    lineTotal: number;
  }[];
}

export interface StaffReport {
  from: string;
  to: string;
  items: { id: string; name: string; sold: number; soldValue: number; steps: Partial<Record<string, number>> }[];
}

export type ReportRange = {
  from?: string;
  to?: string;
};

export type MailProvider = 'GMAIL' | 'HOSTINGER' | 'OTHER';
export type MailPurpose = 'PASSWORD_RESET' | 'LOGIN_CODE' | 'ORDER_UPDATES' | 'INVOICES';

export interface MailAccount {
  id: string;
  name: string;
  provider: MailProvider;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  hasPassword: boolean;
  fromName: string;
  fromEmail: string;
  replyTo: string | null;
  isDefault: boolean;
  isEnabled: boolean;
  lastTestAt: string | null;
  lastTestOk: boolean | null;
  lastError: string | null;
  purposes: MailPurpose[];
}

export interface MailAccountInput {
  name: string;
  provider: MailProvider;
  host?: string;
  port?: number;
  secure?: boolean;
  username: string;
  /** Required when adding; leave out when editing to keep the saved one. */
  password?: string;
  fromName: string;
  fromEmail: string;
  replyTo?: string | null;
  isDefault?: boolean;
  isEnabled?: boolean;
}

export type OrderEmailStage =
  'PROCESSING' | 'VERIFIED' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'COMPLETED' | 'CANCELLED';

export interface MailOverview {
  accounts: MailAccount[];
  /** accountId null = the default mailbox. */
  routes: { purpose: MailPurpose; accountId: string | null }[];
  orderUpdates: { enabled: boolean; stages: OrderEmailStage[] };
  presets: Record<'GMAIL' | 'HOSTINGER', { host: string; port: number; secure: boolean }>;
}

export interface ProfileInput {
  name?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  email?: string;
  currentPassword?: string;
}

/** One SKU to print labels for, as GET /admin/labels/items returns it. */
export interface LabelItemDto {
  sku: string;
  name: string;
  variant: string;
  category: string;
  imageUrl?: string;
  stock: number;
  prices: { storefrontId: string; price: number; mrp: number }[];
}

export interface LabelItemsQuery {
  codes?: string;
  categoryId?: string;
  storefrontId?: string;
  status?: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
  inStock?: boolean;
  since?: string;
  skuFrom?: string;
  skuTo?: string;
  search?: string;
  countOnly?: boolean;
}

export interface LabelItemsResult {
  count: number;
  /** Pieces in stock across the matches. */
  stock: number;
  items: LabelItemDto[];
  truncated?: boolean;
}

// ── Catalogue settings ──

export type PriceStepOp = 'ADD' | 'SUBTRACT' | 'ADD_PERCENT' | 'SUBTRACT_PERCENT';
export interface PriceStep {
  op: PriceStepOp;
  value: number;
}

/** How one price follows from the base sale price. */
export interface PriceRule {
  /** Going up; the last one has `upTo: null` and covers every higher price. */
  bands: { upTo: number | null; steps: PriceStep[] }[];
  /** Round to a multiple of `to` rupees; 0 keeps paise. */
  round: { to: number; mode: 'NEAREST' | 'UP' | 'DOWN' };
}

export interface PriceRuleSet {
  /** Purchase price; null = typed by hand. */
  cost: PriceRule | null;
  /** Sale price per storefront id; one without a rule is priced by hand. */
  brands: Record<string, PriceRule>;
}

export interface Pricing {
  /** The brand whose sale price is typed in. */
  baseStorefrontId: string | null;
  rules: PriceRuleSet;
  /** Categories with their own rules, used instead of `rules`. */
  categories: { categoryId: string; rules: PriceRuleSet }[];
}

export interface CatalogueSettings {
  /** Off = new products come in only through purchases. */
  directProductAdd: boolean;
  pricing: Pricing;
  /** Pieces covered by one barcode label, per storefront id; one left out prints a label per piece. */
  piecesPerLabel: Record<string, number>;
}

export type DuesSide = 'customers' | 'suppliers';

export interface DueBill {
  id: string;
  number: string;
  date: string;
  /** Days since the bill. */
  days: number;
  company: string | null;
  storefront: string | null;
  paymentStatus: PaymentStatus;
  total: number;
  paid: number;
  due: number;
}

export interface DuesReport {
  side: DuesSide;
  asOf: string;
  /** Age bands, youngest first. */
  bands: { label: string; due: number; bills: number }[];
  totals: { due: number; parties: number; bills: number };
  items: {
    /** Null for walk-in sales and purchases without a supplier. */
    id: string | null;
    name: string;
    phone: string | null;
    email: string | null;
    due: number;
    oldestDays: number;
    /** Due per age band, in the order of `bands`. */
    bands: number[];
    bills: DueBill[];
    /** Customers only: the last payment reminder that went out, and how many have. */
    lastRemindedAt?: string | null;
    reminders?: number;
  }[];
}

export type ReminderChannel = 'EMAIL' | 'WHATSAPP';

export interface ReminderSettings {
  /** {name}, {brand}, {due}, {count} and {bills} are filled in. */
  message: string;
  auto: {
    enabled: boolean;
    /** Remind the same customer again after this many days at the earliest. */
    everyDays: number;
    /** Only bills at least this many days old count. */
    minDays: number;
    minAmount: number;
    channels: ReminderChannel[];
  };
}

export interface ReminderResult {
  customerId: string;
  name: string;
  due: number;
  channels: {
    channel: ReminderChannel;
    status: 'SENT' | 'QUEUED' | 'FAILED' | 'SKIPPED';
    note?: string;
    to?: string;
  }[];
}

export interface ReminderLogEntry {
  id: string;
  customerId: string;
  customer: { id: string; name: string };
  channel: ReminderChannel;
  amount: number;
  billCount: number;
  auto: boolean;
  status: 'SENT' | 'QUEUED' | 'FAILED';
  error: string | null;
  sentTo: string | null;
  createdAt: string;
}

export interface BackupInfo {
  id: string;
  kind: 'MANUAL' | 'SAFETY' | 'UPLOADED';
  storedAt: string;
  storedBy: string;
  note: string | null;
  size: number;
  encrypted: boolean;
  /** Null for an uploaded file that is protected with a password. */
  contents: {
    createdAt: string;
    appVersion: string;
    /** Rows per database table. */
    tables: Record<string, number>;
    includesFiles: boolean;
    files: number;
  } | null;
}

export interface BackupJob {
  id: string;
  kind: 'BACKUP' | 'RESTORE' | 'WIPE';
  phase: 'COUNTDOWN' | 'CHECKING' | 'BACKING_UP' | 'REPLACING' | 'DONE' | 'FAILED' | 'CANCELLED';
  percent: number;
  startsAt: string | null;
  startedAt: string;
  finishedAt: string | null;
  error: string | null;
  backupId: string | null;
}

export interface BackupOverview {
  backups: BackupInfo[];
  job: BackupJob | null;
  activity: {
    at: string;
    action: 'BACKUP' | 'UPLOAD' | 'DOWNLOAD' | 'DELETE' | 'RESTORE' | 'WIPE';
    outcome: 'DONE' | 'FAILED' | 'CANCELLED';
    by: string;
    detail: string;
  }[];
  wipe: { phrase: string; delaySeconds: number; codeSentTo: string | null };
  restorePhrase: string;
}

export type CartState = 'active' | 'abandoned' | 'ordered';

export interface CartRow {
  id: string;
  state: CartState;
  storefront: { id: string; name: string };
  customer: { id: string; name: string; email: string | null; phone: string | null } | null;
  sale: { id: string; number: string } | null;
  itemCount: number;
  lines: number;
  value: number;
  code: string | null;
  createdAt: string;
  lastActivityAt: string;
  orderedAt: string | null;
  preview: { sku: string; name: string; imageUrl: string | null }[];
}

export interface CartList {
  total: number;
  page: number;
  pageSize: number;
  items: CartRow[];
}

export interface CartDetail extends Omit<CartRow, 'sale' | 'lines' | 'preview'> {
  sale: { id: string; number: string; total: number; status: string } | null;
  items: {
    sku: string;
    productId: string;
    name: string;
    variant: string;
    imageUrl: string | null;
    quantity: number;
    unitPrice: number;
    /** Null when stock is not tracked. */
    stock: number | null;
    addedAt: string;
  }[];
}

export interface CartInsights {
  days: number;
  hours: number;
  active: { count: number; value: number };
  abandoned: { count: number; value: number };
  ordered: { count: number; value: number };
  /** Percent of carts in the period that became orders. */
  conversion: number;
  products: {
    id: string;
    sku: string;
    name: string;
    imageUrl: string | null;
    carts: number;
    ordered: number;
    abandoned: number;
    quantity: number;
    value: number;
    conversion: number;
  }[];
}
