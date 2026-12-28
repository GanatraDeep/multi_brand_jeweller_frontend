import type { Decimal, Paged, PaymentMethod } from './types';

/* ---------- Accounting: books per brand, plus central books for shared stock ---------- */

export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';
export type PartyType = 'CUSTOMER' | 'SUPPLIER' | 'EMPLOYEE' | 'AFFILIATE';
export type VoucherType = 'MONEY_OUT' | 'MONEY_IN' | 'TRANSFER' | 'JOURNAL' | 'OPENING';
export type GstMode = 'NONE' | 'INCLUDED' | 'ADDED';
/** How a payment was made, plus Razorpay, which orders keep as "Other". */
export type BooksMethod = Exclude<PaymentMethod, 'CREDIT' | 'NOTE'> | 'RAZORPAY';

export interface Book {
  id: string;
  /** The company id, or "central". */
  key: string;
  companyId: string | null;
  name: string;
  /** Nothing on or before this day can change. */
  lockedThrough: string | null;
  canWrite: boolean;
}

export interface BooksAccount {
  id: string;
  /** Set on accounts the software posts to. */
  key: string | null;
  name: string;
  type: AccountType;
  group: string;
  /** Set on cash and bank accounts. */
  bookId: string | null;
  details: string | null;
  isActive: boolean;
  inUse: boolean;
}

export interface BooksSetup {
  books: Book[];
  accounts: BooksAccount[];
  groups: { key: string; type: AccountType; label: string; canAdd: boolean }[];
  /** Account per payment method, by book id. */
  methods: Record<string, Record<BooksMethod, string>>;
  today: string;
}

export interface BooksOverview {
  books: { id: string; name: string }[];
  money: { id: string; name: string; book: string; balance: number }[];
  totals: { money: number; receivable: number; payable: number; stock: number; tax: number };
  months: { month: string; income: number; expenses: number; profit: number }[];
  attention: { suspense: number; openBank: number; uninvoiced: number; billsWithoutGst: number };
}

export interface ReportFigures {
  amount: number;
  previous: number;
  byBook: Record<string, number>;
}
export interface ReportRow extends ReportFigures {
  accountId: string | null;
  name: string;
}
export interface ReportSection extends ReportFigures {
  group: string;
  label: string;
  rows: ReportRow[];
}
export interface ProfitAndLoss {
  from: string;
  to: string;
  previous: { from: string; to: string };
  books: { id: string; name: string }[];
  income: ReportSection[];
  cost: ReportSection[];
  gross: ReportFigures;
  other: ReportSection[];
  expenses: ReportSection[];
  net: ReportFigures;
}
export interface BalanceSheet {
  date: string;
  books: { id: string; name: string }[];
  assets: ReportSection[];
  liabilities: ReportSection[];
  equity: ReportSection;
  totalAssets: ReportFigures;
  totalLiabilities: ReportFigures;
  difference: number;
}
export interface TrialBalance {
  from: string;
  to: string;
  items: {
    accountId: string;
    name: string;
    type: AccountType;
    group: string;
    groupLabel: string;
    opening: number;
    debit: number;
    credit: number;
    closing: number;
  }[];
  totals: { debit: number; credit: number; closingDebit: number; closingCredit: number };
}

interface EntryRef {
  date: string;
  book: string;
  narration: string;
  reference: string | null;
  /** What the entry came from, e.g. "sale", "purchase" or "voucher", with that record's id. */
  source: string;
  sourceId: string;
}
export interface Ledger {
  from: string;
  to: string;
  title: string;
  account: { id: string; name: string; type: AccountType; owner: string | null } | null;
  party: { type: PartyType; id: string; name: string } | null;
  /** Balances are debits less credits. */
  opening: number;
  debit: number;
  credit: number;
  closing: number;
  total: number;
  page: number;
  pageSize: number;
  items: (EntryRef & {
    id: string;
    entryId: string;
    memo: string | null;
    account: string;
    party: string | null;
    debit: number;
    credit: number;
    balance: number;
  })[];
}
export interface DayBookEntry extends EntryRef {
  id: string;
  createdBy: string | null;
  amount: number;
  lines: {
    accountId: string;
    account: string;
    party: string | null;
    memo: string | null;
    debit: number;
    credit: number;
  }[];
}

export interface GstInput {
  mode: GstMode;
  rate: number;
  interState: boolean;
}
export interface BooksParty {
  type: PartyType;
  id: string;
}
export interface VoucherLine {
  accountId: string;
  /** On journals and opening balances: positive is a debit, negative a credit. */
  amount: number;
  memo?: string;
  /** `name` comes back with a saved entry. */
  party?: (BooksParty & { name?: string }) | null;
}
interface VoucherCommon {
  book: string;
  date: string;
  reference?: string;
  notes?: string;
  /** Statement line this explains; matched at once. */
  bankLineId?: string;
}
export type VoucherInput = VoucherCommon &
  (
    | {
        type: 'MONEY_OUT';
        /** Null: not paid yet. */
        accountId: string | null;
        lines: VoucherLine[];
        party?: BooksParty | null;
        /** A supplier typed in for the first time. */
        supplierName?: string;
        gst?: GstInput;
      }
    | { type: 'MONEY_IN'; accountId: string; lines: VoucherLine[]; party?: BooksParty | null }
    | { type: 'TRANSFER'; accountId: string; toAccountId: string; amount: number; fee?: number }
    | { type: 'JOURNAL' | 'OPENING'; lines: VoucherLine[] }
  );
export interface Voucher {
  id: string;
  type: VoucherType;
  number: string;
  date: string;
  amount: number;
  accountId: string | null;
  reference: string | null;
  notes: string | null;
  createdBy: string;
  book: { id: string; name: string };
  party: (BooksParty & { name: string }) | null;
  /** The expense this pays, or the order it refunds. */
  settlesId: string | null;
  saleId: string | null;
  data: {
    lines?: VoucherLine[];
    gst?: GstInput;
    toAccountId?: string;
    fee?: number;
    gstPeriod?: string;
  };
  payments: { id: string; number: string; date: string; amount: number; reference: string | null }[];
  /** Still unpaid. */
  due: number;
}
export interface VoucherQuery {
  book?: string;
  /** One or more kinds, separated by commas. */
  type?: string;
  from?: string;
  to?: string;
  search?: string;
  unpaid?: boolean;
  page?: number;
  pageSize?: number;
}

export type NoteKind = 'CREDIT' | 'DEBIT';
export interface NoteDocument {
  id: string;
  kind: NoteKind;
  companyId: string | null;
  number: string;
  date: string;
  party: string;
  cancelled: boolean;
  invoice: { id: string; number: string } | null;
  total: number;
  paid: number;
  /** Already on earlier notes. */
  noted: number;
  taxRate: number;
  lines: {
    id: string;
    sku: string;
    name: string;
    quantity: number;
    amount: number;
    left: number;
    amountLeft: number;
  }[];
}
export interface NoteInput {
  kind: NoteKind;
  documentId: string;
  date: string;
  reason: string;
  items: { itemId: string; quantity: number; restock: boolean }[];
  otherAmount: number;
}
export interface AccountingNote {
  id: string;
  kind: NoteKind;
  number: string;
  date: string;
  reason: string;
  isCancellation: boolean;
  items: { itemId: string; sku: string; name: string; quantity: number; amount: number; restock: boolean }[];
  otherAmount: number;
  taxRate: number;
  taxableValue: number;
  cgst: number;
  sgst: number;
  igst: number;
  otherTax: number;
  total: number;
  /** Taken off what was due; the rest is owed back. */
  applied: number;
  createdBy: string | null;
  book: { id: string; name: string };
  party: string;
  document: { id: string; number: string; invoice: string | null };
}
export interface AccountingNoteDetail extends AccountingNote {
  company: {
    name: string;
    legalName: string | null;
    gstin: string | null;
    address: string | null;
    state: string | null;
    phone: string | null;
    email: string | null;
  } | null;
  billTo: { name: string; address?: string | null; phone?: string | null; gstin?: string | null } | null;
}
export interface RefundDue {
  saleId: string;
  number: string;
  customer: string;
  phone: string | null;
  cancelled: boolean;
  bookId: string;
  amount: number;
}

export interface SupplierBill {
  id: string;
  number: string;
  date: string;
  /** Null on central bills. */
  company: string | null;
  companyId: string | null;
  supplier: { name: string; gstin: string | null } | null;
  billNumber: string | null;
  subtotal: number;
  total: number;
  gst: GstInput & { amount: number; company: { id: string; name: string } | null };
}
export type BillGstInput = GstInput & { billNumber?: string | null; companyId?: string | null };

export interface BankCandidate {
  id: string;
  date: string;
  amount: number;
  narration: string;
  reference: string | null;
  source: string;
}
export interface BankLine {
  id: string;
  date: string;
  description: string;
  reference: string | null;
  /** Positive is money in. */
  amount: number;
  balance: number | null;
  matches: BankCandidate[];
  suggestions: BankCandidate[];
}
export interface BankStatement {
  account: { id: string; name: string; details: string | null; book: { id: string; name: string; canWrite: boolean } };
  summary: {
    from: string | null;
    until: string | null;
    bookBalance: number;
    statementBalance: number | null;
    openBank: { count: number; amount: number };
    openBooks: { count: number; amount: number };
    difference: number | null;
  };
  batches: { batchId: string; lines: number; from: string; to: string; createdBy: string; createdAt: string }[];
  items: BankLine[];
  total: number;
  page: number;
  pageSize: number;
}
export interface StatementUpload {
  batchId: string;
  added: number;
  already: number;
  skipped: number;
  matched: number;
  from: string;
  to: string;
}

export interface GstAmounts {
  taxable: number;
  total: number;
  cgst: number;
  sgst: number;
  igst: number;
}
type GstHeads = Record<'cgst' | 'sgst' | 'igst', number>;
export interface GstSale extends GstAmounts {
  id: string;
  number: string;
  date: string;
  customer: string;
  gstin: string | null;
  place: string;
  rate: number;
}
export interface GstNote extends GstSale {
  invoice: string;
  invoiceDate: string;
  reason: string;
}
export interface GstReport {
  company: { id: string; name: string; gstin: string | null; state: string | null };
  book: { id: string; name: string; canWrite: boolean };
  from: string;
  to: string;
  b2b: GstSale[];
  b2cl: GstSale[];
  b2cs: (GstAmounts & { place: string; rate: number; interState: boolean })[];
  cdnr: GstNote[];
  cdnur: GstNote[];
  /** Notes already taken off the small-sales totals. */
  smallNotes: number;
  hsn: (GstAmounts & { side: 'B2B' | 'B2C'; hsn: string; rate: number; pieces: number })[];
  documents: { label: string; from: string; to: string; count: number }[];
  inward: (GstAmounts & {
    id: string;
    kind: string;
    number: string;
    billNumber: string | null;
    date: string;
    supplier: string;
    gstin: string | null;
  })[];
  outward: GstAmounts;
  credit: GstAmounts;
  standing: {
    liability: GstHeads;
    credit: GstHeads;
    used: GstHeads;
    cash: GstHeads;
    carried: GstHeads;
    total: number;
  };
  warnings: { uninvoiced: { count: number; total: number }; noGstin: boolean; supplierGstin: number };
  closed: { id: string; number: string; createdBy: string; createdAt: string } | null;
}

export interface BooksYear {
  /** The April it starts in. */
  year: number;
  from: string;
  to: string;
  over: boolean;
  books: {
    id: string;
    name: string;
    lockedThrough: string | null;
    closed: { by: string; at: string; figures: { profit: number; assets: number } } | null;
  }[];
}

type Period = { book?: string; from?: string; to?: string };
export type BooksReport = 'profit-loss' | 'balance-sheet' | 'trial-balance' | 'ledger' | 'day-book' | 'gst';
export type LedgerQuery = Period & {
  accountId?: string;
  partyType?: PartyType;
  partyId?: string;
  page?: number;
  pageSize?: number;
};

type Query = Record<string, string | number | boolean | undefined>;
type RequestFn = <T>(
  method: string,
  path: string,
  body?: unknown,
  query?: Query,
  company?: string | null,
) => Promise<T>;
type DownloadFn = (path: string, query?: Query, company?: string | null) => Promise<Blob>;

/**
 * `book` is a company id, a book id, "central", or left out for every book this person may see. The company picked at
 * the top of the app is not sent: the book decides.
 */
export const accountingApi = (
  request: RequestFn,
  download: DownloadFn,
  fileForm: (file: Blob, filename: string) => FormData,
) => {
  const at = (path: string) => `/admin/accounting/${path}`;
  const get = <T>(path: string, q?: Query) => request<T>('GET', at(path), undefined, q, null);
  const send = <T>(method: string, path: string, body?: unknown) => request<T>(method, at(path), body, undefined, null);
  return {
    setup: () => get<BooksSetup>('setup'),
    overview: (book?: string) => get<BooksOverview>('overview', { book }),
    profitLoss: (q: Period) => get<ProfitAndLoss>('profit-loss', q),
    balanceSheet: (q: Period) => get<BalanceSheet>('balance-sheet', q),
    trialBalance: (q: Period) => get<TrialBalance>('trial-balance', q),
    ledger: (q: LedgerQuery) => get<Ledger>('ledger', q),
    dayBook: (q: Period & { source?: string; search?: string; page?: number; pageSize?: number }) =>
      get<Paged<DayBookEntry>>('day-book', q),
    gst: (q: Period) => get<GstReport>('gst', q),
    closeGst: (body: { book: string; from: string; to: string }) => send<Voucher>('POST', 'gst/close', body),
    excel: (report: BooksReport, q: Query) => download(at(report), { ...q, format: 'xlsx' }, null),
    parties: (q: { type: PartyType; book?: string; search?: string }) =>
      get<{ id: string; name: string; phone: string | null }[]>('parties', q),
    /** Positive: they owe us. */
    balances: (q: { type: PartyType; book?: string }) =>
      get<{ id: string; name: string; balance: number }[]>('balances', q),
    vouchers: (q: VoucherQuery) => get<Paged<Voucher> & { amount: number }>('vouchers', q as Query),
    voucher: (id: string) => get<Voucher>(`vouchers/${id}`),
    createVoucher: (body: VoucherInput) => send<Voucher>('POST', 'vouchers', body),
    updateVoucher: (id: string, body: VoucherInput) => send<Voucher>('PUT', `vouchers/${id}`, body),
    /** Takes the entry out of the books; the record is kept. */
    removeVoucher: (id: string) => send<{ id: string }>('DELETE', `vouchers/${id}`),
    payVoucher: (id: string, body: { accountId: string; amount: number; date: string; reference?: string }) =>
      send<Voucher>('POST', `vouchers/${id}/payments`, body),
    notes: (q: { book?: string; kind?: NoteKind; search?: string; page?: number; pageSize?: number }) =>
      get<Paged<AccountingNote>>('notes', q),
    note: (id: string) => get<AccountingNoteDetail>(`notes/${id}`),
    noteDocument: (kind: NoteKind, id: string) => get<NoteDocument>(`notes/document/${kind}/${id}`),
    createNote: (body: NoteInput) => send<AccountingNoteDetail>('POST', 'notes', body),
    refunds: (book?: string) => get<RefundDue[]>('refunds', { book }),
    refund: (body: { saleId: string; accountId: string; amount: number; date: string; reference?: string }) =>
      send<Voucher>('POST', 'refunds', body),
    bills: (q: Period) => get<SupplierBill[]>('bills', q),
    setBillGst: (id: string, body: BillGstInput) =>
      send<{ id: string; total: Decimal }>('PUT', `bills/${id}/gst`, body),
    bank: (accountId: string, q: { show?: 'open' | 'matched' | 'all'; page?: number; pageSize?: number }) =>
      get<BankStatement>(`bank/${accountId}`, q),
    bankEntries: (accountId: string, search?: string) => get<BankCandidate[]>(`bank/${accountId}/entries`, { search }),
    uploadStatement: (accountId: string, file: File) =>
      send<StatementUpload>('POST', `bank/${accountId}/statement`, fileForm(file, file.name)),
    removeStatement: (accountId: string, batchId: string) =>
      send<{ removed: number }>('DELETE', `bank/${accountId}/statement/${batchId}`),
    autoMatch: (accountId: string) => send<{ matched: number }>('POST', `bank/${accountId}/auto-match`),
    matchLine: (lineId: string, lineIds: string[]) =>
      send<{ matched: number }>('POST', `bank-lines/${lineId}/match`, { lineIds }),
    unmatchLine: (lineId: string) => send<{ id: string }>('DELETE', `bank-lines/${lineId}/match`),
    addAccount: (body: { name: string; group: string; book?: string; details?: string | null }) =>
      send<BooksAccount>('POST', 'accounts', body),
    updateAccount: (id: string, body: { name?: string; details?: string | null; isActive?: boolean }) =>
      send<BooksAccount>('PATCH', `accounts/${id}`, body),
    removeAccount: (id: string) => send<{ id: string }>('DELETE', `accounts/${id}`),
    setMethods: (book: string, body: { methods: Partial<Record<BooksMethod, string>>; applyToPast: boolean }) =>
      send<BooksSetup>('PUT', `books/${book}/methods`, body),
    years: (book?: string) => get<BooksYear[]>('years', { book }),
    /** Owner only, like reopening and locking. */
    closeYear: (book: string, year: number) => send<BooksYear[]>('POST', 'years/close', { book, year }),
    reopenYear: (book: string, year: number) => send<BooksYear[]>('POST', 'years/reopen', { book, year }),
    lock: (book: string, date: string | null) => send<BooksSetup>('PUT', 'lock', { book, date }),
  };
};
