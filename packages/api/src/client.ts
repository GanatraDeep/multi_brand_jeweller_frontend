import { accountingApi } from './accounting';
import { affiliateApi, affiliatePanelApi } from './affiliates';
import type {
  BlogPost,
  CartQuote,
  CheckoutInput,
  CheckoutSettings,
  CheckoutSettingsInput,
  PayMethod,
  PlacedOrder,
  StoreAccount,
  StoreCustomer,
  StoreOrder,
  Discount,
  DiscountInput,
  StoreOffer,
  BlogPostInput,
  BlogPostSummary,
  PublicBlogList,
  PublicBlogPost,
  PublicStorePage,
  StoreDesign,
  StorePage,
  StorePageInput,
} from './design';
import { privateStoreApi, type StoreAccessState, type StoreOrderRequest } from './privateStore';
import { catalogueApi, integrationApi, type PublicCatalogue } from './integrations';
import type {
  Payslip,
  PayslipDraft,
  PayoutMethod,
  PayrollMonth,
  PayrollReport,
  PayrollReportQuery,
  PayrollSettings,
  PayrollSettingsView,
  PunchState,
  SalaryAdvance,
  SalaryAdvanceInput,
} from './payroll';
import type {
  MailAccount,
  MailAccountInput,
  MailOverview,
  ProfileInput,
  AttendanceEntry,
  AttendanceRegister,
  CompanyBillingInput,
  Employee,
  EmployeeInput,
  InvoiceDetail,
  Invoice,
  InvoiceTemplate,
  InvoiceParty,
  InvoiceStatus,
  Category,
  CategoryInput,
  Company,
  Dashboard,
  Me,
  Paged,
  Product,
  ProductInput,
  ListingInput,
  Purchase,
  PurchaseDetail,
  PurchaseInput,
  Sale,
  SaleDetail,
  SaleInput,
  SaleStatus,
  SaleQuote,
  SaleQuoteInput,
  SaleSummary,
  SaleUpdateInput,
  SourceGroup,
  Sticker,
  StickerTemplate,
  StaffUser,
  ProductStatus,
  ApprovalRequest,
  ApprovalRule,
  ApprovalStatus,
  CategoryImportPreview,
  ProductBulkAction,
  Preferences,
  DailyReport,
  StockReport,
  NonMovingReport,
  CategoryReport,
  SkuReport,
  StaffReport,
  DuesReport,
  ReminderChannel,
  ReminderLogEntry,
  ReminderResult,
  ReminderSettings,
  DuesSide,
  BackupInfo,
  BackupJob,
  BackupOverview,
  ReportRange,
  MembershipInput,
  Role,
  RoleInput,
  ProductImportPreview,
  ImportJob,
  CartDetail,
  CartInsights,
  CartList,
  CartState,
  CatalogueSettings,
  LabelItemsQuery,
  LabelItemsResult,
  PriceRulesOptions,
  ProductUpdatePreview,
  PurchaseLinesPreview,
  StockList,
  StoredImage,
  CustomerList,
  CustomerDetail,
  PaymentInput,
  LabelConfig,
  LabelTemplate,
  StockMovement,
  Vendor,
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

/** The change was held for the owner's approval (HTTP 202) instead of being applied. */
export class ApprovalPendingError extends ApiError {
  constructor(public readonly request: ApprovalRequest) {
    super(202, 'Sent to the owner for approval', { request });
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

  /**
   * `company` overrides the selected company for one call: a company id, or null to send none
   * (central purchases, which belong to no single brand).
   */
  async function send(method: string, path: string, body?: unknown, query?: Query, company?: string | null) {
    const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers };
    const token = opts.getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;
    const companyId = company === undefined ? opts.getCompanyId?.() : company;
    if (companyId) headers['X-Company-Id'] = companyId;
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
    // FormData sets its own multipart Content-Type with the boundary.
    if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

    const res = await doFetch(buildUrl(opts.baseUrl, path, query), {
      ...opts.init,
      method,
      headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      let data: unknown;
      try {
        data = text ? JSON.parse(text) : undefined;
      } catch {
        data = text;
      }
      throw new ApiError(res.status, errorMessage(data, res.statusText), data);
    }
    return res;
  }

  async function request<T>(
    method: string,
    path: string,
    body?: unknown,
    query?: Query,
    company?: string | null,
  ): Promise<T> {
    const res = await send(method, path, body, query, company);
    const text = await res.text();
    const data = text ? JSON.parse(text) : undefined;
    if (res.status === 202 && data?.approvalRequired) throw new ApprovalPendingError(data.request);
    return data as T;
  }

  /** Downloads a file (e.g. an Excel template or report) as a Blob. */
  async function download(path: string, query?: Query, company?: string | null): Promise<Blob> {
    return (await send('GET', path, undefined, query, company)).blob();
  }

  const fileForm = (file: Blob, filename: string) => {
    const form = new FormData();
    form.append('file', file, filename);
    return form;
  };

  return {
    request,
    download,
    accounting: accountingApi(request, download, fileForm),
    auth: {
      login: (email: string, password: string) =>
        request<{ accessToken: string }>('POST', '/auth/login', { email, password }),
      me: () => request<Me>('GET', '/auth/me'),
      /** Keys left out are kept; null clears one. */
      setPreferences: (body: { [K in keyof Preferences]?: Preferences[K] | null }) =>
        request<Preferences>('PUT', '/auth/me/preferences', body),
      /** Whether the login page can offer password reset and email sign-in codes. */
      options: () => request<{ passwordReset: boolean; loginCode: boolean }>('GET', '/auth/options'),
      forgotPassword: (email: string) => request<{ sent: true }>('POST', '/auth/forgot-password', { email }),
      resetPassword: (email: string, code: string, password: string) =>
        request<{ accessToken: string }>('POST', '/auth/reset-password', { email, code, password }),
      sendLoginCode: (email: string) => request<{ sent: true }>('POST', '/auth/login-code', { email }),
      loginWithCode: (email: string, code: string) =>
        request<{ accessToken: string }>('POST', '/auth/login-code/verify', { email, code }),
      updateProfile: (body: ProfileInput) =>
        request<Pick<Me, 'id' | 'name' | 'email' | 'phone' | 'avatarUrl'>>('PATCH', '/auth/me', body),
      /** Other devices are signed out; go on with the returned token. */
      changePassword: (currentPassword: string, newPassword: string) =>
        request<{ accessToken: string } | undefined>('PUT', '/auth/me/password', { currentPassword, newPassword }),
    },
    mail: {
      overview: () => request<MailOverview>('GET', '/admin/mail'),
      createAccount: (body: MailAccountInput) => request<MailAccount>('POST', '/admin/mail/accounts', body),
      updateAccount: (id: string, body: Partial<MailAccountInput>) =>
        request<MailAccount>('PATCH', `/admin/mail/accounts/${id}`, body),
      removeAccount: (id: string) => request<void>('DELETE', `/admin/mail/accounts/${id}`),
      test: (id: string, to: string) =>
        request<{ ok: boolean; error?: string }>('POST', `/admin/mail/accounts/${id}/test`, { to }),
      setRoutes: (body: { routes: MailOverview['routes']; orderUpdates?: MailOverview['orderUpdates'] }) =>
        request<MailOverview>('PUT', '/admin/mail/routes', body),
    },
    companies: {
      list: () => request<Company[]>('GET', '/admin/companies'),
      create: (body: { name: string; slug: string; legalName?: string; gstin?: string; invoicePrefix?: string }) =>
        request<Company>('POST', '/admin/companies', body),
      /** Legal name, GSTIN, state, GST rate and other details printed on invoices. Super admin only. */
      update: (id: string, body: CompanyBillingInput) => request<Company>('PATCH', `/admin/companies/${id}`, body),
    },
    invoices: {
      list: (q: { search?: string; status?: InvoiceStatus; page?: number; pageSize?: number } = {}) =>
        request<Paged<Invoice>>('GET', '/admin/invoices', undefined, q),
      get: (id: string) => request<InvoiceDetail>('GET', `/admin/invoices/${id}`),
      /** Raises the invoice for an order. companyId: the order's company. */
      create: (body: {
        companyId: string;
        saleId: string;
        placeOfSupply?: string;
        billTo?: InvoiceParty;
        notes?: string;
      }) => request<InvoiceDetail>('POST', '/admin/invoices', body),
      update: (id: string, companyId: string, body: { onHold?: boolean; notes?: string | null }) =>
        request<InvoiceDetail>('PATCH', `/admin/invoices/${id}`, { ...body, companyId }),
      xlsx: (id: string) => download(`/admin/invoices/${id}/xlsx`),
      /** Emails the invoice with its Excel copy; `to` defaults to the customer's email. */
      email: (id: string, companyId: string, body: { to?: string; message?: string } = {}) =>
        request<{ sent: true; to: string }>('POST', `/admin/invoices/${id}/email`, { ...body, companyId }),
    },
    invoiceTemplates: {
      list: () => request<InvoiceTemplate[]>('GET', '/admin/invoice-templates'),
      create: (body: Pick<InvoiceTemplate, 'name' | 'layout' | 'settings'> & { isDefault?: boolean }) =>
        request<InvoiceTemplate>('POST', '/admin/invoice-templates', body),
      update: (id: string, body: Partial<Pick<InvoiceTemplate, 'name' | 'layout' | 'settings' | 'isDefault'>>) =>
        request<InvoiceTemplate>('PATCH', `/admin/invoice-templates/${id}`, body),
      remove: (id: string) => request<void>('DELETE', `/admin/invoice-templates/${id}`),
      /** Which template each brand uses; templateId null = the default. */
      assign: (assignments: { storefrontId: string; templateId: string | null }[]) =>
        request<InvoiceTemplate[]>('PUT', '/admin/invoice-templates/assignments', { assignments }),
    },
    hr: {
      employees: () => request<Employee[]>('GET', '/admin/hr/employees'),
      createEmployee: (body: EmployeeInput) =>
        request<Employee>('POST', '/admin/hr/employees', body, undefined, body.companyId),
      updateEmployee: (id: string, body: Partial<EmployeeInput> & { companyId: string }) =>
        request<Employee>('PATCH', `/admin/hr/employees/${id}`, body, undefined, body.companyId),
      register: (q: { month?: string; status?: 'ACTIVE' | 'INACTIVE' | 'ALL' } = {}) =>
        request<AttendanceRegister>('GET', '/admin/hr/attendance', undefined, q),
      /** Saves days for employees of one company; status null clears a day. */
      mark: (companyId: string, entries: AttendanceEntry[]) =>
        request<{ saved: number }>('PUT', '/admin/hr/attendance', { companyId, entries }, undefined, companyId),
      myAttendance: (month?: string) =>
        request<AttendanceRegister>('GET', '/admin/hr/me/attendance', undefined, { month }),
      myPunch: () => request<PunchState>('GET', '/admin/hr/me/punch'),
      /** Punches in, or out when already in. */
      punch: () => request<PunchState>('POST', '/admin/hr/me/punch'),
      punchFor: (companyId: string, employeeId: string) =>
        request<PunchState>('POST', `/admin/hr/employees/${employeeId}/punch`, undefined, undefined, companyId),
    },
    /** Calls that change something name the employee's company, so they work from "All brands" too. */
    payroll: {
      settings: () => request<PayrollSettingsView>('GET', '/admin/hr/payroll/settings'),
      /** Super admin only. */
      saveSettings: (companyIds: string[], settings: PayrollSettings) =>
        request<PayrollSettingsView['companies']>('PUT', '/admin/hr/payroll/settings', { companyIds, settings }),
      /** Finalised slips, or a live draft worked out from attendance. */
      month: (month: string) => request<PayrollMonth>('GET', '/admin/hr/payroll', undefined, { month }),
      monthXlsx: (month: string) => download('/admin/hr/payroll', { month, format: 'xlsx' }),
      saveDraft: (companyId: string, employeeId: string, month: string, data: PayslipDraft) =>
        request<{ saved: true }>('PUT', '/admin/hr/payroll/draft', { employeeId, month, data }, undefined, companyId),
      finalize: (companyId: string, month: string) =>
        request<PayrollMonth>('POST', '/admin/hr/payroll/finalize', { month }, undefined, companyId),
      reopen: (companyId: string, month: string) =>
        request<PayrollMonth>('POST', '/admin/hr/payroll/reopen', { month }, undefined, companyId),
      /** `payment` null marks the slips unpaid again. */
      pay: (
        companyId: string,
        slipIds: string[],
        payment: { paidOn: string; method: PayoutMethod; reference?: string | null } | null,
      ) => request<{ updated: number }>('POST', '/admin/hr/payroll/pay', { slipIds, payment }, undefined, companyId),
      slip: (id: string) => request<Payslip>('GET', `/admin/hr/payroll/slips/${id}`),
      mySlips: () => request<Payslip[]>('GET', '/admin/hr/me/payslips'),
      advances: () => request<SalaryAdvance[]>('GET', '/admin/hr/advances'),
      createAdvance: (companyId: string, body: SalaryAdvanceInput) =>
        request<{ id: string }>('POST', '/admin/hr/advances', body, undefined, companyId),
      updateAdvance: (
        companyId: string,
        id: string,
        body: Partial<Pick<SalaryAdvanceInput, 'instalment' | 'startMonth' | 'note'>>,
      ) => request<{ id: string }>('PATCH', `/admin/hr/advances/${id}`, body, undefined, companyId),
      repayAdvance: (companyId: string, id: string, body: { amount: number; date: string; note?: string | null }) =>
        request<{ id: string }>('POST', `/admin/hr/advances/${id}/repay`, body, undefined, companyId),
      removeAdvance: (companyId: string, id: string) =>
        request<{ id: string }>('DELETE', `/admin/hr/advances/${id}`, undefined, undefined, companyId),
      report: (q: PayrollReportQuery) => request<PayrollReport>('GET', '/admin/hr/payroll/report', undefined, { ...q }),
      reportXlsx: (q: PayrollReportQuery) => download('/admin/hr/payroll/report', { ...q, format: 'xlsx' }),
    },
    reports: {
      daily: (date?: string) => request<DailyReport>('GET', '/admin/reports/daily', undefined, { date }),
      stock: (q: ReportRange & { categoryId?: string; search?: string } = {}) =>
        request<StockReport>('GET', '/admin/reports/stock', undefined, q),
      nonMoving: (q: ReportRange & { categoryId?: string } = {}) =>
        request<NonMovingReport>('GET', '/admin/reports/non-moving', undefined, q),
      categories: (q: ReportRange = {}) => request<CategoryReport>('GET', '/admin/reports/categories', undefined, q),
      sku: (q: ReportRange & { sku: string }) => request<SkuReport>('GET', '/admin/reports/sku', undefined, q),
      staff: (q: ReportRange = {}) => request<StaffReport>('GET', '/admin/reports/staff', undefined, q),
      /** Unpaid bills by customer or supplier, with ageing. */
      dues: (side: DuesSide, q: { search?: string; minDays?: number } = {}) =>
        request<DuesReport>('GET', `/admin/reports/dues/${side}`, undefined, q),
      /** Any report above as an Excel file. */
      excel: (
        report: 'daily' | 'stock' | 'non-moving' | 'categories' | 'sku' | 'staff' | `dues/${DuesSide}`,
        q: Record<string, string | undefined>,
      ) => download(`/admin/reports/${report}`, { ...q, format: 'xlsx' }),
    },
    /** Payment reminders to customers who owe money, by hand or on a schedule. */
    reminders: {
      settings: () => request<ReminderSettings>('GET', '/admin/reminders/settings'),
      saveSettings: (body: ReminderSettings) => request<ReminderSettings>('PUT', '/admin/reminders/settings', body),
      send: (body: { customerIds: string[]; channels: ReminderChannel[]; message?: string }) =>
        request<ReminderResult[]>('POST', '/admin/reminders/send', body),
      log: (customerId?: string) => request<ReminderLogEntry[]>('GET', '/admin/reminders', undefined, { customerId }),
    },
    /** Super admin only. Jobs run on the server; follow them with progress. */
    backups: {
      overview: () => request<BackupOverview>('GET', '/admin/backups'),
      create: (body: { includeFiles: boolean; password?: string; note?: string }) =>
        request<BackupJob>('POST', '/admin/backups', body),
      upload: (file: Blob, filename: string) =>
        request<BackupInfo>('POST', '/admin/backups/upload', fileForm(file, filename)),
      /** A short-lived address the browser can download from directly, however big the file is. */
      downloadUrl: async (id: string, accountPassword: string) => {
        const link = await request<{ path: string }>('POST', `/admin/backups/${id}/download`, { accountPassword });
        return buildUrl(opts.baseUrl, link.path);
      },
      remove: (id: string, accountPassword: string) =>
        request<void>('POST', `/admin/backups/${id}/delete`, { accountPassword }),
      restore: (id: string, body: { accountPassword: string; confirm: string; password?: string }) =>
        request<BackupJob>('POST', `/admin/backups/${id}/restore`, body),
      wipeCode: (accountPassword: string) =>
        request<{ codeSentTo: string | null }>('POST', '/admin/backups/wipe/code', { accountPassword }),
      wipe: (body: { accountPassword: string; confirm: string; code?: string }) =>
        request<BackupJob>('POST', '/admin/backups/wipe', body),
      progress: (jobId: string) => request<BackupJob>('GET', `/backups/progress/${jobId}`),
      cancel: (jobId: string) => request<void>('POST', `/admin/backups/job/${jobId}/cancel`),
    },
    dashboard: {
      get: (days = 30) => request<Dashboard>('GET', '/admin/dashboard', undefined, { days }),
    },
    users: {
      list: () => request<StaffUser[]>('GET', '/admin/users'),
      permissions: () => request<string[]>('GET', '/admin/users/permissions'),
      create: (body: { email: string; name: string; phone?: string; password: string; isSuperAdmin?: boolean }) =>
        request<StaffUser>('POST', '/admin/users', body),
      update: (
        id: string,
        body: Partial<{ name: string; phone: string; password: string; isActive: boolean; isSuperAdmin: boolean }>,
      ) => request<StaffUser>('PATCH', `/admin/users/${id}`, body),
      setMemberships: (id: string, body: MembershipInput[]) =>
        request<StaffUser>('PUT', `/admin/users/${id}/memberships`, body),
    },
    roles: {
      list: () => request<Role[]>('GET', '/admin/roles'),
      create: (body: RoleInput) => request<Role>('POST', '/admin/roles', body),
      update: (id: string, body: Partial<RoleInput>) => request<Role>('PATCH', `/admin/roles/${id}`, body),
      remove: (id: string) => request<void>('DELETE', `/admin/roles/${id}`),
    },
    imports: {
      productTemplate: () => download('/admin/import/products/template'),
      previewProducts: (file: Blob, filename: string) =>
        request<ProductImportPreview>('POST', '/admin/import/products/preview', fileForm(file, filename)),
      /** Starts the import on the server and returns at once; follow it with importJob. */
      importProducts: (file: Blob, filename: string, downloadImages: boolean, skipExisting = true) =>
        request<ImportJob>('POST', '/admin/import/products', fileForm(file, filename), {
          downloadImages,
          skipExisting,
        }),
      /** Current products as Excel (optionally one category or status) to edit and upload to updateProducts. */
      exportProducts: (q: { categoryId?: string; status?: string } = {}) =>
        download('/admin/import/products/export', q),
      previewProductUpdates: (file: Blob, filename: string) =>
        request<ProductUpdatePreview>('POST', '/admin/import/products/update/preview', fileForm(file, filename)),
      /** Applies the edited sheet on the server and returns at once; follow it with importJob. */
      updateProducts: (file: Blob, filename: string, downloadImages: boolean) =>
        request<ImportJob>('POST', '/admin/import/products/update', fileForm(file, filename), { downloadImages }),
      /** What the saved price rules would change on existing products. Owner only. */
      previewPriceRules: (body: PriceRulesOptions) =>
        request<ProductUpdatePreview>('POST', '/admin/import/products/price-rules/preview', body),
      /** Applies them on the server and returns at once; follow it with importJob. */
      applyPriceRules: (body: PriceRulesOptions) =>
        request<ImportJob>('POST', '/admin/import/products/price-rules', body),
      importJob: (id: string) => request<ImportJob>('GET', `/admin/import/jobs/${id}`),
      importJobs: () => request<ImportJob[]>('GET', '/admin/import/jobs'),
      categoryTemplate: () => download('/admin/import/categories/template'),
      previewCategories: (file: Blob, filename: string) =>
        request<CategoryImportPreview>('POST', '/admin/import/categories/preview', fileForm(file, filename)),
      importCategories: (file: Blob, filename: string, downloadImages: boolean) =>
        request<{ saved: { id: string; name: string; created: boolean }[]; skipped: number; warnings: string[] }>(
          'POST',
          '/admin/import/categories',
          fileForm(file, filename),
          { downloadImages },
        ),
      purchaseTemplate: () => download('/admin/import/purchase-lines/template'),
      /** Nothing is saved: the checked lines fill the purchase form. */
      previewPurchaseLines: (file: Blob, filename: string) =>
        request<PurchaseLinesPreview>(
          'POST',
          '/admin/import/purchase-lines/preview',
          fileForm(file, filename),
          undefined,
          null,
        ),
    },
    storefronts: {
      list: () => request<Storefront[]>('GET', '/admin/storefronts'),
      create: (body: StorefrontInput) => request<Storefront>('POST', '/admin/storefronts', body),
      update: (id: string, body: Partial<StorefrontInput>) =>
        request<Storefront>('PATCH', `/admin/storefronts/${id}`, body),
      design: (id: string) => request<StoreDesign>('GET', `/admin/storefronts/${id}/design`),
      saveDesign: (id: string, body: StoreDesign) =>
        request<StoreDesign>('PUT', `/admin/storefronts/${id}/design`, body),
      pages: (id: string) => request<StorePage[]>('GET', `/admin/storefronts/${id}/pages`),
      createPage: (id: string, body: StorePageInput) =>
        request<StorePage>('POST', `/admin/storefronts/${id}/pages`, body),
      updatePage: (id: string, pageId: string, body: Partial<StorePageInput>) =>
        request<StorePage>('PATCH', `/admin/storefronts/${id}/pages/${pageId}`, body),
      removePage: (id: string, pageId: string) => request<void>('DELETE', `/admin/storefronts/${id}/pages/${pageId}`),
      posts: (
        id: string,
        q: { search?: string; status?: 'all' | 'published' | 'draft'; page?: number; pageSize?: number } = {},
      ) => request<Paged<BlogPostSummary>>('GET', `/admin/storefronts/${id}/posts`, undefined, q),
      post: (id: string, postId: string) => request<BlogPost>('GET', `/admin/storefronts/${id}/posts/${postId}`),
      createPost: (id: string, body: BlogPostInput) =>
        request<BlogPost>('POST', `/admin/storefronts/${id}/posts`, body),
      updatePost: (id: string, postId: string, body: Partial<BlogPostInput>) =>
        request<BlogPost>('PATCH', `/admin/storefronts/${id}/posts/${postId}`, body),
      removePost: (id: string, postId: string) => request<void>('DELETE', `/admin/storefronts/${id}/posts/${postId}`),
      discounts: (id: string) => request<Discount[]>('GET', `/admin/storefronts/${id}/discounts`),
      createDiscount: (id: string, body: DiscountInput) =>
        request<Discount>('POST', `/admin/storefronts/${id}/discounts`, body),
      updateDiscount: (id: string, discountId: string, body: Partial<DiscountInput>) =>
        request<Discount>('PATCH', `/admin/storefronts/${id}/discounts/${discountId}`, body),
      removeDiscount: (id: string, discountId: string) =>
        request<void>('DELETE', `/admin/storefronts/${id}/discounts/${discountId}`),
      checkout: (id: string) => request<CheckoutSettings>('GET', `/admin/storefronts/${id}/checkout`),
      saveCheckout: (id: string, body: CheckoutSettingsInput) =>
        request<CheckoutSettings>('PUT', `/admin/storefronts/${id}/checkout`, body),
    },
    categories: {
      list: () => request<Category[]>('GET', '/admin/categories'),
      create: (body: {
        name: string;
        slug: string;
        skuPrefix: string;
        attributes?: { name: string; values?: string[] }[];
      }) => request<Category>('POST', '/admin/categories', body),
      /** `attributes`, when sent, replaces the whole list. */
      update: (id: string, body: Partial<CategoryInput>) => request<Category>('PATCH', `/admin/categories/${id}`, body),
      /** Deletes categories that have no products. */
      remove: (ids: string[]) => request<{ deleted: number }>('POST', '/admin/categories/delete', { ids }),
    },
    catalogueSettings: {
      get: () => request<CatalogueSettings>('GET', '/admin/catalogue-settings'),
      /** Owner only. */
      save: (body: CatalogueSettings) => request<CatalogueSettings>('PUT', '/admin/catalogue-settings', body),
    },
    approvals: {
      actions: () => request<{ key: string; label: string }[]>('GET', '/admin/approvals/actions'),
      rules: () => request<ApprovalRule[]>('GET', '/admin/approvals/rules'),
      setRules: (rules: ApprovalRule[]) => request<ApprovalRule[]>('PUT', '/admin/approvals/rules', rules),
      list: (status?: ApprovalStatus) => request<ApprovalRequest[]>('GET', '/admin/approvals', undefined, { status }),
      count: () => request<{ pending: number }>('GET', '/admin/approvals/count'),
      approve: (id: string, note?: string) =>
        request<ApprovalRequest>('POST', `/admin/approvals/${id}/approve`, { note }),
      reject: (id: string, note?: string) =>
        request<ApprovalRequest>('POST', `/admin/approvals/${id}/reject`, { note }),
      cancel: (id: string) => request<ApprovalRequest>('POST', `/admin/approvals/${id}/cancel`, {}),
    },
    products: {
      list: (
        q: { search?: string; categoryId?: string; status?: ProductStatus; page?: number; pageSize?: number } = {},
      ) => request<Paged<Product>>('GET', '/admin/products', undefined, q),
      get: (id: string) => request<Product>('GET', `/admin/products/${id}`),
      create: (body: ProductInput) => request<Product>('POST', '/admin/products', body),
      update: (
        id: string,
        body: Partial<
          Pick<ProductInput, 'name' | 'description' | 'status' | 'costPrice' | 'weightGrams' | 'trackStock'>
        >,
      ) => request<Product>('PATCH', `/admin/products/${id}`, body),
      /** "delete" archives products that already have orders, purchases or stock history. */
      bulk: (action: ProductBulkAction, ids: string[]) =>
        request<{ updated: number; deleted: number; archived: number }>('POST', '/admin/products/bulk', {
          action,
          ids,
        }),
      setImages: (id: string, images: { url: string; alt?: string }[]) =>
        request<Product>('PUT', `/admin/products/${id}/images`, { images }),
      setListing: (id: string, body: ListingInput) => request<Product>('PUT', `/admin/products/${id}/listings`, body),
    },
    media: {
      /** Uploads an image file of any size; the server stores it as compressed WebP. */
      upload: (file: Blob, filename = 'image') => {
        const form = new FormData();
        form.append('file', file, filename);
        return request<StoredImage>('POST', '/admin/media', form);
      },
      /** The server downloads a public image link and stores it as compressed WebP. */
      importUrl: (url: string) => request<StoredImage>('POST', '/admin/media/import', { url }),
    },
    carts: {
      list: (
        q: {
          storefrontId?: string;
          state?: CartState;
          hours?: number;
          search?: string;
          page?: number;
          pageSize?: number;
        } = {},
      ) => request<CartList>('GET', '/admin/carts', undefined, q),
      get: (id: string, hours?: number) => request<CartDetail>('GET', `/admin/carts/${id}`, undefined, { hours }),
      insights: (q: { storefrontId?: string; hours?: number; days?: number } = {}) =>
        request<CartInsights>('GET', '/admin/carts/insights', undefined, q),
    },
    customers: {
      list: (q: { search?: string; owing?: boolean; page?: number; pageSize?: number } = {}) =>
        request<CustomerList>('GET', '/admin/customers', undefined, q),
      get: (id: string) => request<CustomerDetail>('GET', `/admin/customers/${id}`),
    },
    labels: {
      /** SKUs to print, picked by codes or filters; countOnly gives just the totals. */
      items: (q: LabelItemsQuery) => request<LabelItemsResult>('GET', '/admin/labels/items', undefined, { ...q }),
    },
    labelTemplates: {
      list: () => request<LabelTemplate[]>('GET', '/admin/label-templates'),
      create: (body: { name: string; config: LabelConfig; isDefault?: boolean }) =>
        request<LabelTemplate>('POST', '/admin/label-templates', body),
      update: (id: string, body: Partial<{ name: string; config: LabelConfig; isDefault: boolean }>) =>
        request<LabelTemplate>('PATCH', `/admin/label-templates/${id}`, body),
      remove: (id: string) => request<{ ok: true }>('DELETE', `/admin/label-templates/${id}`),
    },
    inventory: {
      stock: (
        q: { search?: string; categoryId?: string; outOfStock?: boolean; page?: number; pageSize?: number } = {},
      ) => request<StockList>('GET', '/admin/inventory/stock', undefined, q),
      movements: (q: { variantId?: string; page?: number; pageSize?: number } = {}) =>
        request<StockMovement[]>('GET', '/admin/inventory/movements', undefined, q),
    },
    purchases: {
      list: (q: { search?: string; page?: number; pageSize?: number } = {}) =>
        request<Paged<Purchase>>('GET', '/admin/purchases', undefined, q),
      vendors: () => request<Vendor[]>('GET', '/admin/purchases/vendors'),
      get: (id: string) => request<PurchaseDetail>('GET', `/admin/purchases/${id}`),
      /** `companyId` null pays a central bill. */
      recordPayment: (id: string, companyId: string | null, body: PaymentInput) =>
        request<PurchaseDetail>('POST', `/admin/purchases/${id}/payments`, body, undefined, companyId),
      /** No companyId = central purchase, whatever brand is selected. */
      create: (body: PurchaseInput) =>
        request<PurchaseDetail>('POST', '/admin/purchases', body, undefined, body.companyId ?? null),
    },
    sales: {
      /** The order as Excel: customer and order details, and every item with its photo. */
      xlsx: (id: string) => download(`/admin/sales/${id}/xlsx`),
      list: (
        q: {
          status?: SaleStatus;
          storefrontId?: string;
          source?: SourceGroup;
          cod?: boolean;
          from?: string;
          to?: string;
          search?: string;
          page?: number;
          pageSize?: number;
        } = {},
      ) => request<Paged<Sale>>('GET', '/admin/sales', undefined, q),
      get: (id: string) => request<SaleDetail>('GET', `/admin/sales/${id}`),
      recordPayment: (id: string, companyId: string, body: PaymentInput) =>
        request<SaleDetail>('POST', `/admin/sales/${id}/payments`, { ...body, companyId }),
      create: (body: SaleInput) => request<SaleDetail>('POST', '/admin/sales', body),
      /** Prices an order without saving it. */
      quote: (body: SaleQuoteInput) => request<SaleQuote>('POST', '/admin/sales/quote', body),
      /** Sales by source and brand. */
      summary: (q: ReportRange = {}) => request<SaleSummary>('GET', '/admin/sales/summary', undefined, q),
      update: (id: string, companyId: string, body: SaleUpdateInput) =>
        request<SaleDetail>('PATCH', `/admin/sales/${id}`, { ...body, companyId }),
      /** companyId: the order's company (needed when viewing "All brands"). */
      advance: (id: string, companyId: string, status: SaleStatus, note?: string) =>
        request<SaleDetail>('PATCH', `/admin/sales/${id}/status`, { companyId, status, note }),
      cancel: (id: string, companyId: string, reason?: string) =>
        request<SaleDetail>('POST', `/admin/sales/${id}/cancel`, { companyId, reason }),
    },
    shipping: {
      /** Delivery orders with everything their sticker prints. */
      stickers: (
        q: {
          /** Comma-separated order ids; the other filters are then ignored. */
          ids?: string;
          show?: 'pending' | 'printed' | 'all';
          storefrontId?: string;
          search?: string;
          page?: number;
          pageSize?: number;
        } = {},
      ) => request<Paged<Sticker>>('GET', '/admin/shipping/stickers', undefined, q),
      markPrinted: (ids: string[]) => request<{ printed: number }>('POST', '/admin/shipping/stickers/printed', { ids }),
      templates: () => request<StickerTemplate[]>('GET', '/admin/shipping/templates'),
      createTemplate: (body: Pick<StickerTemplate, 'name' | 'config'> & Partial<Omit<StickerTemplate, 'id'>>) =>
        request<StickerTemplate>('POST', '/admin/shipping/templates', body),
      updateTemplate: (id: string, body: Partial<Omit<StickerTemplate, 'id'>>) =>
        request<StickerTemplate>('PATCH', `/admin/shipping/templates/${id}`, body),
      removeTemplate: (id: string) => request<void>('DELETE', `/admin/shipping/templates/${id}`),
    },
    affiliates: affiliateApi(request),
    privateStores: privateStoreApi(request),
    catalogues: catalogueApi(request),
    integrations: integrationApi(request),
    store: {
      affiliate: affiliatePanelApi(request),
      catalogue: (token: string, q: { search?: string; category?: string; page?: number; pageSize?: number } = {}) =>
        request<PublicCatalogue>('GET', `/store/catalogues/${encodeURIComponent(token)}`, undefined, q),
      access: () => request<StoreAccessState>('GET', '/store/access'),
      /** Checks a private brand's link and tells until when it works. */
      openLink: (token: string) => request<{ expiresAt: string }>('POST', '/store/access/link', { token }),
      orderRequest: (token: string) =>
        request<StoreOrderRequest>('GET', `/store/order-requests/${encodeURIComponent(token)}`),
      config: () => request<StoreConfig>('GET', '/store/config'),
      categories: () => request<StoreCategory[]>('GET', '/store/categories'),
      products: (
        q: {
          category?: string;
          search?: string;
          sort?: StoreSort;
          page?: number;
          pageSize?: number;
          minPrice?: number;
          maxPrice?: number;
          /** "Colour:Gold|Silver;Size:7" */
          attrs?: string;
          inStock?: boolean;
          /** Comma-separated SKUs. */
          skus?: string;
        } = {},
      ) => request<Paged<StoreProduct>>('GET', '/store/products', undefined, q),
      page: (slug: string) => request<PublicStorePage>('GET', `/store/pages/${encodeURIComponent(slug)}`),
      product: (sku: string) => request<StoreProduct>('GET', `/store/products/${encodeURIComponent(sku)}`),
      blog: (q: { tag?: string; page?: number; pageSize?: number } = {}) =>
        request<PublicBlogList>('GET', '/store/blog', undefined, q),
      post: (slug: string) => request<PublicBlogPost>('GET', `/store/blog/${encodeURIComponent(slug)}`),
      offers: () => request<StoreOffer[]>('GET', '/store/offers'),
      quote: (body: { items: { sku: string; quantity: number }[]; code?: string | null; paymentMethod?: PayMethod }) =>
        request<CartQuote>('POST', '/store/cart/quote', body),
      checkout: (body: CheckoutInput) => request<PlacedOrder>('POST', '/store/checkout', body),
      order: (token: string) => request<StoreOrder>('GET', `/store/orders/${encodeURIComponent(token)}`),
      confirmRazorpay: (token: string, body: { orderId: string; paymentId: string; signature: string }) =>
        request<StoreOrder>('POST', `/store/orders/${encodeURIComponent(token)}/razorpay`, body),
      sendCode: (email: string) => request<{ sent: boolean }>('POST', '/store/account/code', { email }),
      verifyCode: (email: string, code: string) =>
        request<{ token: string; customer: StoreCustomer }>('POST', '/store/account/verify', { email, code }),
      account: () => request<StoreAccount>('GET', '/store/account'),
      updateAccount: (body: { name?: string; phone?: string; address?: string }) =>
        request<StoreCustomer>('PATCH', '/store/account', body),
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
